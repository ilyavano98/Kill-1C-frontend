import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';

const PricingModal = ({
                          show,
                          onHide,
                          editing,
                          form,
                          setForm,
                          priceTypes,
                          services,
                          items,
                          units,
                          pricingCategories,
                          onSave,
                          loading,
                      }) => {
    const [lines, setLines] = useState(form.lines || []);

    useEffect(() => {
        setLines(form.lines || []);
    }, [form.lines]);

    const addLine = () => {
        setLines([
            ...lines,
            {
                priceTypeId: '',
                subjectType: 'SERVICE',
                subjectId: '',
                categoryId: '',
                unitId: '',
                minimumQuantity: 1,
                price: 0,
            },
        ]);
    };

    const removeLine = (index) => {
        const newLines = lines.filter((_, i) => i !== index);
        setLines(newLines);
    };

    const handleLineChange = (index, field, value) => {
        const newLines = [...lines];
        newLines[index] = { ...newLines[index], [field]: value };
        setLines(newLines);
    };

    const handleFormChange = (field, value) => {
        setForm({ ...form, [field]: value });
    };

    const handleSave = () => {
        onSave({ ...form, lines });
    };

    // Получение списка объектов в зависимости от subjectType
    const getSubjectOptions = (subjectType) => {
        if (subjectType === 'SERVICE') {
            return services.map(s => ({ value: s.id, label: s.name }));
        }
        return items.map(i => ({ value: i.id, label: i.name }));
    };

    return (
        <Modal show={show} onHide={onHide} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование документа' : 'Новый документ'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Дата действия</Form.Label>
                            <Form.Control
                                type="date"
                                value={form.effectiveDate || ''}
                                onChange={(e) => handleFormChange('effectiveDate', e.target.value)}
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

                <h6 className="mt-3">Строки документа</h6>
                <div className="table-responsive">
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th>Вид цены</th>
                            <th>Тип объекта</th>
                            <th>Объект</th>
                            <th>Категория</th>
                            <th>Ед. изм.</th>
                            <th>Мин. кол-во</th>
                            <th>Цена</th>
                            <th></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => (
                            <tr key={idx}>
                                <td>
                                    <Form.Select
                                        size="sm"
                                        value={line.priceTypeId || ''}
                                        onChange={(e) => handleLineChange(idx, 'priceTypeId', e.target.value)}
                                    >
                                        <option value="">Выберите вид</option>
                                        {priceTypes.map(pt => (
                                            <option key={pt.id} value={pt.id}>{pt.name}</option>
                                        ))}
                                    </Form.Select>
                                </td>
                                <td>
                                    <Form.Select
                                        size="sm"
                                        value={line.subjectType || 'SERVICE'}
                                        onChange={(e) => handleLineChange(idx, 'subjectType', e.target.value)}
                                    >
                                        <option value="SERVICE">Услуга</option>
                                        <option value="INVENTORY_ITEM">Товар</option>
                                    </Form.Select>
                                </td>
                                <td>
                                    <Form.Select
                                        size="sm"
                                        value={line.subjectId || ''}
                                        onChange={(e) => handleLineChange(idx, 'subjectId', e.target.value)}
                                    >
                                        <option value="">Выберите объект</option>
                                        {getSubjectOptions(line.subjectType).map(opt => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </Form.Select>
                                </td>
                                <td>
                                    <Form.Select
                                        size="sm"
                                        value={line.categoryId || ''}
                                        onChange={(e) => handleLineChange(idx, 'categoryId', e.target.value)}
                                    >
                                        <option value="">Не выбрана</option>
                                        {pricingCategories.map(c => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </Form.Select>
                                </td>
                                <td>
                                    <Form.Select
                                        size="sm"
                                        value={line.unitId || ''}
                                        onChange={(e) => handleLineChange(idx, 'unitId', e.target.value)}
                                    >
                                        <option value="">Не выбрана</option>
                                        {units.map(u => (
                                            <option key={u.id} value={u.id}>{u.name}</option>
                                        ))}
                                    </Form.Select>
                                </td>
                                <td>
                                    <Form.Control
                                        size="sm"
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={line.minimumQuantity || 1}
                                        onChange={(e) => handleLineChange(idx, 'minimumQuantity', e.target.value)}
                                    />
                                </td>
                                <td>
                                    <Form.Control
                                        size="sm"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={line.price || 0}
                                        onChange={(e) => handleLineChange(idx, 'price', e.target.value)}
                                    />
                                </td>
                                <td>
                                    <Button
                                        variant="outline-danger"
                                        size="sm"
                                        onClick={() => removeLine(idx)}
                                    >
                                        ✕
                                    </Button>
                                </td>
                            </tr>
                        ))}
                        {lines.length === 0 && (
                            <tr>
                                <td colSpan="8" className="text-center text-muted">Нет строк</td>
                            </tr>
                        )}
                        </tbody>
                    </Table>
                </div>
                <Button variant="outline-primary" size="sm" onClick={addLine}>
                    + Добавить строку
                </Button>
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

export default PricingModal;