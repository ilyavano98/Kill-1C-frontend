import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';

const ItemModal = ({
                       show,
                       onHide,
                       editing,
                       form,
                       setForm,
                       categories,
                       units,
                       onSave,
                       loading,
                   }) => {
    const [unitRows, setUnitRows] = useState(form.units || []);

    useEffect(() => {
        setUnitRows(form.units || []);
    }, [form.units]);

    const addUnitRow = () => {
        setUnitRows([
            ...unitRows,
            {
                name: '',
                multiplier: 1,
                baseUnit: false,
                forSale: false,
                forWriteOff: false,
            },
        ]);
    };

    const removeUnitRow = (index) => {
        const newRows = unitRows.filter((_, i) => i !== index);
        setUnitRows(newRows);
    };

    const handleUnitChange = (index, field, value) => {
        const newRows = [...unitRows];
        newRows[index] = { ...newRows[index], [field]: value };
        setUnitRows(newRows);
    };

    const handleFormChange = (field, value) => {
        setForm({ ...form, [field]: value });
    };

    const handleSave = () => {
        // Передаём в форму единицы
        onSave({ ...form, units: unitRows });
    };

    return (
        <Modal show={show} onHide={onHide} size="lg">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование товара' : 'Новый товар'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Наименование*</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.name || ''}
                                onChange={(e) => handleFormChange('name', e.target.value)}
                                required
                            />
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Артикул</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.sku || ''}
                                onChange={(e) => handleFormChange('sku', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                </Row>

                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Бренд</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.brand || ''}
                                onChange={(e) => handleFormChange('brand', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Категория</Form.Label>
                            <Form.Select
                                value={form.categoryId || ''}
                                onChange={(e) => handleFormChange('categoryId', e.target.value)}
                            >
                                <option value="">Выберите категорию</option>
                                {categories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                ))}
                            </Form.Select>
                        </Form.Group>
                    </Col>
                </Row>

                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Тип учёта (Серия)</Form.Label>
                            <Form.Select
                                value={form.trackingType || 'QUANTITY'}
                                onChange={(e) => handleFormChange('trackingType', e.target.value)}
                            >
                                <option value="QUANTITY">Количественный</option>
                                <option value="BATCH">Партионный</option>
                                <option value="SERIAL">Серийный</option>
                                <option value="BATCH_AND_SERIAL">Партионно-серийный</option>
                            </Form.Select>
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Штрихкод</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.barcode || ''}
                                onChange={(e) => handleFormChange('barcode', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                </Row>

                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Цена продажи, ₽*</Form.Label>
                            <Form.Control
                                type="number"
                                min="0"
                                step="0.01"
                                value={form.price || ''}
                                onChange={(e) => handleFormChange('price', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Тип товара</Form.Label>
                            <Form.Select
                                value={form.itemType || 'PRODUCT'}
                                onChange={(e) => handleFormChange('itemType', e.target.value)}
                            >
                                <option value="PRODUCT">Товар</option>
                                <option value="EQUIPMENT">Оборудование</option>
                            </Form.Select>
                        </Form.Group>
                    </Col>
                </Row>

                <h6 className="mt-3">Единицы измерения</h6>
                <div className="table-responsive mb-3">
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th>Наименование</th>
                            <th>Коэффициент</th>
                            <th>Базовая</th>
                            <th>Для продажи</th>
                            <th>Для списания</th>
                            <th></th>
                        </tr>
                        </thead>
                        <tbody>
                        {unitRows.map((row, idx) => (
                            <tr key={idx}>
                                <td>
                                    <Form.Control
                                        size="sm"
                                        type="text"
                                        value={row.name || ''}
                                        onChange={(e) => handleUnitChange(idx, 'name', e.target.value)}
                                    />
                                </td>
                                <td>
                                    <Form.Control
                                        size="sm"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={row.multiplier || 1}
                                        onChange={(e) => handleUnitChange(idx, 'multiplier', e.target.value)}
                                    />
                                </td>
                                <td>
                                    <Form.Check
                                        type="checkbox"
                                        checked={row.baseUnit || false}
                                        onChange={(e) => handleUnitChange(idx, 'baseUnit', e.target.checked)}
                                    />
                                </td>
                                <td>
                                    <Form.Check
                                        type="checkbox"
                                        checked={row.forSale || false}
                                        onChange={(e) => handleUnitChange(idx, 'forSale', e.target.checked)}
                                    />
                                </td>
                                <td>
                                    <Form.Check
                                        type="checkbox"
                                        checked={row.forWriteOff || false}
                                        onChange={(e) => handleUnitChange(idx, 'forWriteOff', e.target.checked)}
                                    />
                                </td>
                                <td>
                                    <Button
                                        variant="outline-danger"
                                        size="sm"
                                        onClick={() => removeUnitRow(idx)}
                                    >
                                        ✕
                                    </Button>
                                </td>
                            </tr>
                        ))}
                        {unitRows.length === 0 && (
                            <tr>
                                <td colSpan="6" className="text-center text-muted">Нет единиц измерения</td>
                            </tr>
                        )}
                        </tbody>
                    </Table>
                    <Button variant="outline-primary" size="sm" onClick={addUnitRow}>
                        + Добавить единицу
                    </Button>
                </div>

                <Row className="mb-3">
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Критический остаток</Form.Label>
                            <Form.Control
                                type="number"
                                min="0"
                                step="1"
                                value={form.minimumStock || 0}
                                onChange={(e) => handleFormChange('minimumStock', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Ставка НДС, %</Form.Label>
                            <Form.Control
                                type="number"
                                min="0"
                                step="0.01"
                                value={form.vatRate || 0}
                                onChange={(e) => handleFormChange('vatRate', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Размер НДС, ₽</Form.Label>
                            <Form.Control
                                type="number"
                                min="0"
                                step="0.01"
                                value={form.vatAmount || 0}
                                onChange={(e) => handleFormChange('vatAmount', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                </Row>

                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Название в чеке</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.receiptName || ''}
                                onChange={(e) => handleFormChange('receiptName', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Комментарий</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.comment || ''}
                                onChange={(e) => handleFormChange('comment', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                </Row>

                <Form.Group className="mb-3">
                    <Form.Check
                        type="checkbox"
                        label="Маркированная продукция"
                        checked={form.isMarked || false}
                        onChange={(e) => handleFormChange('isMarked', e.target.checked)}
                    />
                </Form.Group>

                <div className="text-muted small">
                    Внимание! После использования товара где-либо, единицы измерения изменить будет невозможно!
                </div>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onHide} disabled={loading}>
                    Отмена
                </Button>
                <Button variant="primary" onClick={handleSave} disabled={loading}>
                    {loading ? 'Сохранение...' : 'Сохранить'}
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default ItemModal;