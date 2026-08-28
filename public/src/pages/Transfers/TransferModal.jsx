import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';

const TransferModal = ({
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
                unitId: '',
                quantity: 1,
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

    const totalQuantity = lines.reduce((acc, l) => acc + (Number(l.quantity) || 0), 0);

    return (
        <Modal show={show} onHide={onHide} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование перемещения' : 'Новое перемещение товаров'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Склад-отправитель</Form.Label>
                            <Form.Select
                                value={form.sourceId || ''}
                                onChange={(e) => handleFormChange('sourceId', e.target.value)}
                            >
                                <option value="">Выберите склад</option>
                                {locations.map(loc => (
                                    <option key={loc.id} value={loc.id}>{loc.name}</option>
                                ))}
                            </Form.Select>
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Склад-получатель</Form.Label>
                            <Form.Select
                                value={form.destinationId || ''}
                                onChange={(e) => handleFormChange('destinationId', e.target.value)}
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

                <h6 className="mt-3">Товары</h6>
                <div className="table-responsive">
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th style={{ width: '30%' }}>Товар (партия)</th>
                            <th style={{ width: '20%' }}>Ед. изм.</th>
                            <th style={{ width: '25%' }}>Кол-во</th>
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
                                                    {lot?.item?.name || 'Без названия'} (партия {lot.batchNumber})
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
                                        {lots.find(l => l.id === Number(line.lotId))?.units?.map(u => (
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

                <Row className="mt-3">
                    <Col>
                        <span>Кол-во товаров: <strong>{totalQuantity}</strong></span>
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

export default TransferModal;