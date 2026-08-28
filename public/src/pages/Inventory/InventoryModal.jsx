import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';

const InventoryModal = ({
                            show,
                            onHide,
                            editing,
                            form,
                            setForm,
                            locations,
                            unitTypes,
                            items,
                            lots,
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
                actualQuantity: 0,
                manualPrice: 0,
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
        const payload = { ...form, lines };
        onSave(payload);
    };

    return (
        <Modal show={show} onHide={onHide} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование инвентаризации' : 'Новая инвентаризация'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row className="mb-3">
                    <Col md={6}>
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
                </Row>

                <Form.Group className="mb-3">
                    <Form.Label>Комментарий</Form.Label>
                    <Form.Control
                        as="textarea"
                        rows={2}
                        value={form.comment || ''}
                        onChange={(e) => handleFormChange('comment', e.target.value)}
                    />
                </Form.Group>

                <h6 className="mt-3">Товары (фактические остатки)</h6>
                <div className="table-responsive">
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th style={{ width: '30%' }}>Товар (партия)</th>
                            <th style={{ width: '20%' }}>Фактическое кол-во</th>
                            <th style={{ width: '20%' }}>Цена (для излишка)</th>
                            <th style={{ width: '5%' }}></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => (
                            <tr key={idx}>
                                <td>
                                    <Form.Select
                                        size="sm"
                                        value={line.lotId || ''}
                                        onChange={(e) => handleLineChange(idx, 'lotId', e.target.value)}
                                    >
                                        <option value="">Выберите партию</option>
                                        {lots.map(lot => {
                                            return (
                                                <option key={lot.id} value={lot.id}>
                                                    {lot.item?.name || 'Без названия'} (партия {lot.batchNumber})
                                                </option>
                                            );
                                        })}
                                    </Form.Select>
                                </td>
                                <td>
                                    <Form.Control
                                        size="sm"
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={line.actualQuantity || 0}
                                        onChange={(e) => handleLineChange(idx, 'actualQuantity', e.target.value)}
                                    />
                                </td>
                                <td>
                                    <Form.Control
                                        size="sm"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={line.manualPrice || 0}
                                        onChange={(e) => handleLineChange(idx, 'manualPrice', e.target.value)}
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
                                <td colSpan="4" className="text-center text-muted">Нет товаров</td>
                            </tr>
                        )}
                        </tbody>
                    </Table>
                </div>
                <Button variant="outline-primary" size="sm" onClick={addLine}>
                    + Добавить товар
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

export default InventoryModal;