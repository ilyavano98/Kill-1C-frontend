import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';

const ReceiptModal = ({
                          show,
                          onHide,
                          editing,
                          form,
                          setForm,
                          locations,
                          units,
                          items,
                          lots,
                          categories,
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
                lotId: '',
                unitId: '',
                quantity: 1,
                price: 0,
                categoryId: '',
            },
        ]);
    };

    const removeLine = (index) => {
        const newLines = lines.filter((_, i) => i !== index);
        setLines(newLines);
    };

    const handleLineChange = (index, field, value) => {
        const newLines = [...lines];
        const line = { ...newLines[index], [field]: value };
        newLines[index] = line;
        setLines(newLines);
    };

    const handleFormChange = (field, value) => {
        setForm({ ...form, [field]: value });
    };

    const handleSave = () => {
        const payload = { ...form, lines };
        onSave(payload);
    };

    const totalQuantity = lines.reduce((acc, l) => acc + (Number(l.quantity) || 0), 0);
    const totalSum = lines.reduce((acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.price) || 0), 0);

    return (
        <Modal show={show} onHide={onHide} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование поступления' : 'Новое поступление товаров'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row className="mb-3">
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Склад</Form.Label>
                            <Form.Select
                                value={form.locationId || ''}
                                onChange={(e) => handleFormChange('locationId', e.target.value)}
                            >
                                <option value="">Выберите склад</option>
                                {locations.map(loc => (
                                    <option key={loc.id} value={loc.id}>{loc.name}</option>
                                ))}
                            </Form.Select>
                        </Form.Group>
                    </Col>
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Дата создания</Form.Label>
                            <Form.Control
                                type="date"
                                value={form.createdAt || ''}
                                onChange={(e) => handleFormChange('createdAt', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Дата операции</Form.Label>
                            <Form.Control
                                type="date"
                                value={form.operationDate || ''}
                                onChange={(e) => handleFormChange('operationDate', e.target.value)}
                            />
                        </Form.Group>
                    </Col>
                </Row>

                <Form.Group className="mb-3">
                    <Form.Label>Комментарий</Form.Label>
                    <Form.Control
                        type="text"
                        value={form.comment || ''}
                        onChange={(e) => handleFormChange('comment', e.target.value)}
                    />
                </Form.Group>

                <h6 className="mt-3">Товары</h6>
                <div className="table-responsive">
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th style={{ width: '20%' }}>Товар (партия)</th>
                            <th style={{ width: '15%' }}>Ед. изм.</th>
                            <th style={{ width: '10%' }}>Кол-во</th>
                            <th style={{ width: '15%' }}>Цена за ед., ₽</th>
                            <th style={{ width: '15%' }}>Сумма, ₽</th>
                            <th style={{ width: '15%' }}>Категория</th>
                            <th style={{ width: '5%' }}></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => {
                            const selectedLot = lots.find(l => l.id === Number(line.lotId));
                            const itemName = selectedLot ? items.find(i => i.id === selectedLot.itemId)?.name : '';
                            const availableUnits = units.filter(u => u.itemId === selectedLot?.itemId);
                            const sum = (Number(line.quantity) || 0) * (Number(line.price) || 0);
                            return (
                                <tr key={idx}>
                                    <td>
                                        <Form.Select
                                            size="sm"
                                            value={line.lotId || ''}
                                            onChange={(e) => handleLineChange(idx, 'lotId', e.target.value)}
                                        >
                                            <option value="">Выберите партию</option>
                                            {lots.map(lot => {
                                                const item = items.find(i => i.id === lot.itemId);
                                                return (
                                                    <option key={lot.id} value={lot.id}>
                                                        {item?.name || 'Без названия'} (партия {lot.batchNumber})
                                                    </option>
                                                );
                                            })}
                                        </Form.Select>
                                    </td>
                                    <td>
                                        <Form.Select
                                            size="sm"
                                            value={line.unitId || ''}
                                            onChange={(e) => handleLineChange(idx, 'unitId', e.target.value)}
                                        >
                                            <option value="">Выберите ед.</option>
                                            {availableUnits.map(u => (
                                                <option key={u.id} value={u.id}>{u.name}</option>
                                            ))}
                                        </Form.Select>
                                    </td>
                                    <td>
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={line.quantity || 0}
                                            onChange={(e) => handleLineChange(idx, 'quantity', e.target.value)}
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
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            readOnly
                                            value={sum.toFixed(2)}
                                            style={{ backgroundColor: '#f0f0f0' }}
                                        />
                                    </td>
                                    <td>
                                        <Form.Select
                                            size="sm"
                                            value={line.categoryId || ''}
                                            onChange={(e) => handleLineChange(idx, 'categoryId', e.target.value)}
                                        >
                                            <option value="">Выберите категорию</option>
                                            {categories.map(cat => (
                                                <option key={cat.id} value={cat.id}>{cat.name}</option>
                                            ))}
                                        </Form.Select>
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
                            );
                        })}
                        {lines.length === 0 && (
                            <tr>
                                <td colSpan="7" className="text-center text-muted">Нет товаров</td>
                            </tr>
                        )}
                        </tbody>
                    </Table>
                </div>
                <Button variant="outline-primary" size="sm" onClick={addLine}>
                    + Добавить товар
                </Button>

                <Row className="mt-3">
                    <Col md={6}>
                        <span>Кол-во товаров: <strong>{totalQuantity}</strong></span>
                    </Col>
                    <Col md={6} className="text-end">
                        <span>Итого: <strong>{totalSum.toFixed(2)} ₽</strong></span>
                    </Col>
                </Row>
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

export default ReceiptModal;