import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';
import { validateField } from '../../utils/validation';
import SelectSearch from '../../components/SelectSearch/SelectSearch';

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
    const [errors, setErrors] = useState({});

    useEffect(() => {
        setLines(form.lines || []);
    }, [form.lines]);

    // --- Строки инвентаризации ---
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
        const errorKey = `line_${index}_${field}`;
        if (errors[errorKey]) {
            setErrors(prev => ({ ...prev, [errorKey]: null }));
        }
    };

    const handleLineBlur = (index, field, value) => {
        const fieldConfig = lineFields.find(f => f.key === field);
        if (fieldConfig) {
            const error = validateField(fieldConfig, value);
            const errorKey = `line_${index}_${field}`;
            setErrors(prev => ({ ...prev, [errorKey]: error }));
        }
    };

    // --- Обработчики формы ---
    const handleFormChange = (field, value) => {
        setForm({ ...form, [field]: value });
        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: null }));
        }
    };

    const handleBlur = (field, value) => {
        const fieldConfig = formFields.find(f => f.key === field);
        if (fieldConfig) {
            const error = validateField(fieldConfig, value);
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

        if (lines.length === 0) {
            newErrors.lines = 'Добавьте хотя бы один товар';
            hasError = true;
        } else {
            lines.forEach((line, idx) => {
                // lotId и actualQuantity обязательны
                ['lotId', 'actualQuantity'].forEach(field => {
                    const fieldConfig = lineFields.find(f => f.key === field);
                    if (fieldConfig) {
                        const value = line[field] ?? '';
                        const error = validateField(fieldConfig, value);
                        if (error) {
                            newErrors[`line_${idx}_${field}`] = error;
                            hasError = true;
                        }
                    }
                });
                // manualPrice необязателен, но если указан, проверяем min=0
                if (line.manualPrice !== undefined && line.manualPrice !== '') {
                    const priceConfig = lineFields.find(f => f.key === 'manualPrice');
                    if (priceConfig) {
                        const error = validateField(priceConfig, line.manualPrice);
                        if (error) {
                            newErrors[`line_${idx}_manualPrice`] = error;
                            hasError = true;
                        }
                    }
                }
            });
        }

        setErrors(newErrors);
        return !hasError;
    };

    const handleSave = () => {
        if (validateForm()) {
            const payload = {
                locationId: Number(form.locationId),
                comment: form.comment || '',
                lines: lines.map(line => ({
                    lotId: Number(line.lotId),
                    actualQuantity: Number(line.actualQuantity),
                    manualPrice: line.manualPrice ? Number(line.manualPrice) : 0,
                })),
            };
            onSave(payload);
        }
    };

    // --- Конфигурация полей формы ---
    const formFields = [
        { key: 'locationId', fieldType: 'select', label: 'Склад', required: true },
        { key: 'comment', fieldType: 'text', label: 'Комментарий', required: false },
    ];

    // --- Конфигурация полей строк ---
    const lineFields = [
        { key: 'lotId', fieldType: 'select', label: 'Партия', required: true },
        { key: 'actualQuantity', fieldType: 'number', label: 'Факт. кол-во', required: true, min: 0 },
        { key: 'manualPrice', fieldType: 'number', label: 'Цена (излишек)', required: false, min: 0 },
    ];

    // Опции для складов
    const locationOptions = locations.map(l => ({ value: l.id, label: l.name }));

    // Опции для лотов
    const lotOptions = lots.map(lot => ({
        value: lot.id,
        label: `${lot.item?.name || 'Без названия'} (партия ${lot.batchNumber || 'без номера'})`
    }));

    return (
        <Modal show={show} onHide={onHide} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование инвентаризации' : 'Новая инвентаризация'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Склад*</Form.Label>
                            <SelectSearch
                                options={locationOptions}
                                value={form.locationId}
                                onChange={(val) => handleFormChange('locationId', val)}
                                placeholder="Выберите склад"
                                isDisabled={loading}
                            />
                            {errors.locationId && <div className="text-danger small">{errors.locationId}</div>}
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

                <h6 className="mt-3">Товары (фактические остатки)</h6>
                <div className="table-responsive" style={{ overflow: 'visible' }}>
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th style={{ width: '30%' }}>Партия*</th>
                            <th style={{ width: '20%' }}>Фактическое кол-во*</th>
                            <th style={{ width: '20%' }}>Цена (для излишка)</th>
                            <th style={{ width: '5%' }}></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => {
                            const errorLotId = errors[`line_${idx}_lotId`];
                            const errorActualQty = errors[`line_${idx}_actualQuantity`];
                            const errorManualPrice = errors[`line_${idx}_manualPrice`];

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
                                        {errorLotId && <div className="text-danger small">{errorLotId}</div>}
                                    </td>
                                    <td>
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={line.actualQuantity || 0}
                                            onChange={(e) => handleLineChange(idx, 'actualQuantity', e.target.value)}
                                            onBlur={(e) => handleLineBlur(idx, 'actualQuantity', e.target.value)}
                                            isInvalid={!!errorActualQty}
                                        />
                                        {errorActualQty && <div className="text-danger small">{errorActualQty}</div>}
                                    </td>
                                    <td>
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={line.manualPrice || 0}
                                            onChange={(e) => handleLineChange(idx, 'manualPrice', e.target.value)}
                                            onBlur={(e) => handleLineBlur(idx, 'manualPrice', e.target.value)}
                                            isInvalid={!!errorManualPrice}
                                        />
                                        {errorManualPrice && <div className="text-danger small">{errorManualPrice}</div>}
                                    </td>
                                    <td>
                                        <Button variant="outline-danger" size="sm" onClick={() => removeLine(idx)}>
                                            ✕
                                        </Button>
                                    </td>
                                </tr>
                            );
                        })}
                        {lines.length === 0 && (
                            <tr>
                                <td colSpan="4" className="text-center text-muted">Нет товаров</td>
                            </tr>
                        )}
                        </tbody>
                    </Table>
                    {errors.lines && <div className="text-danger">{errors.lines}</div>}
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