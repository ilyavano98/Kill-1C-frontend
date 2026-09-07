import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';
import { validateField } from '../../utils/validation';
import SelectSearch from "../../components/SelectSearch/SelectSearch";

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
    const [errors, setErrors] = useState({});

    useEffect(() => {
        setLines(form.lines || []);
    }, [form.lines]);

    // --- Строки перемещения ---
    const addLine = () => {
        setLines([...lines, { lotId: '', unitId: '', quantity: 1 }]);
    };

    const removeLine = (index) => {
        setLines(lines.filter((_, i) => i !== index));
    };

    const handleLineChange = (index, field, value) => {
        const newLines = [...lines];
        newLines[index] = { ...newLines[index], [field]: value };
        setLines(newLines);
        const key = `line_${index}_${field}`;
        if (errors[key]) setErrors(prev => ({ ...prev, [key]: null }));
    };

    const handleLineBlur = (index, field, value) => {
        const config = lineFields.find(f => f.key === field);
        if (config) {
            const error = validateField(config, value);
            setErrors(prev => ({ ...prev, [`line_${index}_${field}`]: error }));
        }
    };

    // --- Поля формы ---
    const handleFormChange = (field, value) => {
        setForm({ ...form, [field]: value });
        if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
    };

    const handleBlur = (field, value) => {
        const config = formFields.find(f => f.key === field);
        if (config) {
            const error = validateField(config, value);
            setErrors(prev => ({ ...prev, [field]: error }));
        }
    };

    // --- Валидация всей формы ---
    const validateForm = () => {
        const newErrors = {};
        let hasError = false;

        formFields.forEach(f => {
            const value = form[f.key] ?? '';
            const error = validateField(f, value);
            if (error) {
                newErrors[f.key] = error;
                hasError = true;
            }
        });

        // Спецпроверка: sourceId и destinationId не должны совпадать
        if (form.sourceId && form.destinationId && form.sourceId === form.destinationId) {
            newErrors.destinationId = 'Склады должны различаться';
            hasError = true;
        }

        if (lines.length === 0) {
            newErrors.lines = 'Добавьте хотя бы один товар';
            hasError = true;
        } else {
            lines.forEach((line, idx) => {
                ['lotId', 'unitId', 'quantity'].forEach(field => {
                    const config = lineFields.find(f => f.key === field);
                    if (config) {
                        const value = line[field] ?? '';
                        const error = validateField(config, value);
                        if (error) {
                            newErrors[`line_${idx}_${field}`] = error;
                            hasError = true;
                        }
                    }
                });
            });
        }

        setErrors(newErrors);
        return !hasError;
    };

    const handleSave = () => {
        if (validateForm()) {
            const payload = {
                sourceId: Number(form.sourceId),
                destinationId: Number(form.destinationId),
                comment: form.comment || '',
                lines: lines.map(l => ({
                    lotId: Number(l.lotId),
                    unitId: Number(l.unitId),
                    quantity: Number(l.quantity),
                })),
            };
            onSave(payload);
        }
    };

    // --- Конфигурация полей ---
    const formFields = [
        { key: 'sourceId', fieldType: 'select', label: 'Склад-отправитель', required: true },
        { key: 'destinationId', fieldType: 'select', label: 'Склад-получатель', required: true },
        { key: 'comment', fieldType: 'text', label: 'Комментарий', required: false },
    ];

    const lineFields = [
        { key: 'lotId', fieldType: 'select', label: 'Партия', required: true },
        { key: 'unitId', fieldType: 'select', label: 'Ед. изм.', required: true },
        { key: 'quantity', fieldType: 'number', label: 'Кол-во', required: true, min: 0.01 },
    ];

    // Доступные единицы для строки
    const getAvailableUnits = (line) => {
        if (!line.lotId) return [];
        const lot = lots.find(l => l.id === Number(line.lotId));
        if (!lot) return [];
        return unitTypes.filter(u => u.itemId === lot.itemId);
    };

    const totalQuantity = lines.reduce((acc, l) => acc + (Number(l.quantity) || 0), 0);

    // Опции для складов
    const locationOptions = locations.map(l => ({ value: l.id, label: l.name }));

    return (
        <Modal show={show} onHide={onHide} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование перемещения' : 'Новое перемещение товаров'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Склад-отправитель*</Form.Label>
                            <SelectSearch
                                options={locationOptions}
                                value={form.sourceId}
                                onChange={(val) => handleFormChange('sourceId', val)}
                                placeholder="Выберите склад"
                                isDisabled={loading}
                            />
                            {errors.sourceId && <div className="text-danger small">{errors.sourceId}</div>}
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Склад-получатель*</Form.Label>
                            <SelectSearch
                                options={locationOptions}
                                value={form.destinationId}
                                onChange={(val) => handleFormChange('destinationId', val)}
                                placeholder="Выберите склад"
                                isDisabled={loading}
                            />
                            {errors.destinationId && <div className="text-danger small">{errors.destinationId}</div>}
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
                        onBlur={(e) => handleBlur('comment', e.target.value)}
                        isInvalid={!!errors.comment}
                    />
                    <Form.Control.Feedback type="invalid">{errors.comment}</Form.Control.Feedback>
                </Form.Group>

                <h6 className="mt-3">Товары</h6>
                <div className="table-responsive" style={{ overflow: 'visible' }}>
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th style={{ width: '30%' }}>Партия*</th>
                            <th style={{ width: '20%' }}>Ед. изм.*</th>
                            <th style={{ width: '25%' }}>Кол-во*</th>
                            <th style={{ width: '5%' }}></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => {
                            const errLotId = errors[`line_${idx}_lotId`];
                            const errUnitId = errors[`line_${idx}_unitId`];
                            const errQty = errors[`line_${idx}_quantity`];

                            // Опции для лотов (используем вложенный объект item)
                            const lotOptions = lots.map(lot => ({
                                value: lot.id,
                                label: `${lot.item?.name || 'Без названия'} (партия ${lot.batchNumber || 'без номера'})`
                            }));

                            // Опции для единиц (зависят от выбранного лота)
                            const unitOptions = getAvailableUnits(line).map(u => ({
                                value: u.id,
                                label: u.name
                            }));

                            return (
                                <tr key={idx}>
                                    <td>
                                        <SelectSearch
                                            options={lotOptions}
                                            value={line.lotId}
                                            onChange={(val) => handleLineChange(idx, 'lotId', val)}
                                            placeholder="Выберите партию"
                                            isDisabled={loading}
                                            className="select-sm"
                                        />
                                        {errLotId && <div className="text-danger small">{errLotId}</div>}
                                    </td>
                                    <td>
                                        <SelectSearch
                                            options={unitOptions}
                                            value={line.unitId}
                                            onChange={(val) => handleLineChange(idx, 'unitId', val)}
                                            placeholder="Выберите ед."
                                            isDisabled={loading || !line.lotId}
                                            className="select-sm"
                                        />
                                        {errUnitId && <div className="text-danger small">{errUnitId}</div>}
                                    </td>
                                    <td>
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={line.quantity || 0}
                                            onChange={(e) => handleLineChange(idx, 'quantity', e.target.value)}
                                            onBlur={(e) => handleLineBlur(idx, 'quantity', e.target.value)}
                                            isInvalid={!!errQty}
                                        />
                                        {errQty && <div className="text-danger small">{errQty}</div>}
                                    </td>
                                    <td>
                                        <Button variant="outline-danger" size="sm" onClick={() => removeLine(idx)}>✕</Button>
                                    </td>
                                </tr>
                            );
                        })}
                        {lines.length === 0 && (
                            <tr><td colSpan="4" className="text-center text-muted">Нет товаров</td></tr>
                        )}
                        </tbody>
                    </Table>
                    {errors.lines && <div className="text-danger">{errors.lines}</div>}
                </div>
                <Button variant="outline-primary" size="sm" onClick={addLine}>+ Добавить товар</Button>

                <Row className="mt-3">
                    <Col><span>Кол-во товаров: <strong>{totalQuantity}</strong></span></Col>
                </Row>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onHide} disabled={loading}>Отмена</Button>
                <Button variant="primary" onClick={handleSave} disabled={loading}>
                    {loading ? 'Сохранение...' : 'Сохранить'}
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default TransferModal;