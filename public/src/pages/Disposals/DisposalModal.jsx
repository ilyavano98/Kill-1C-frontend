import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';
import { validateField } from '../../utils/validation';
import SelectSearch from "../../components/SelectSearch/SelectSearch";


const DisposalModal = ({
                           show,
                           onHide,
                           editing,
                           form,
                           setForm,
                           locations,
                           unitTypes,
                           items,
                           lots,
                           reasons,
                           onSave,
                           loading,
                       }) => {
    const [lines, setLines] = useState(form.lines || []);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        setLines(form.lines || []);
    }, [form.lines]);

    // --- Строки списания ---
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
                ['lotId', 'unitId', 'quantity'].forEach(field => {
                    const fieldConfig = lineFields.find(f => f.key === field);
                    if (fieldConfig) {
                        const value = line[field] ?? '';
                        const error = validateField(fieldConfig, value);
                        if (error) {
                            const errorKey = `line_${idx}_${field}`;
                            newErrors[errorKey] = error;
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
                locationId: Number(form.locationId),
                reasonId: Number(form.reasonId),
                comment: form.comment || '',
                lines: lines.map(line => ({
                    lotId: Number(line.lotId),
                    unitId: Number(line.unitId),
                    quantity: Number(line.quantity),
                })),
            };
            onSave(payload);
        }
    };

    // --- Конфигурация полей формы ---
    const formFields = [
        { key: 'locationId', fieldType: 'select', label: 'Склад', required: true },
        { key: 'reasonId', fieldType: 'select', label: 'Причина списания', required: true },
        { key: 'comment', fieldType: 'text', label: 'Комментарий', required: false },
    ];

    // --- Конфигурация полей строк ---
    const lineFields = [
        { key: 'lotId', fieldType: 'select', label: 'Партия', required: true },
        { key: 'unitId', fieldType: 'select', label: 'Ед. изм.', required: true },
        { key: 'quantity', fieldType: 'number', label: 'Кол-во', required: true, min: 0.01 },
    ];

    // Доступные единицы для строки
    const getAvailableUnits = (line) => {
        if (!line.lotId) return [];
        const selectedLot = lots.find(l => l.id === Number(line.lotId));
        if (!selectedLot) return [];
        return unitTypes.filter(u => u.itemId === selectedLot.itemId);
    };

    // Опции для причины
    const reasonOptions = reasons
        .filter(r => r.active !== false)
        .map(r => ({ value: r.id, label: `${r.code} — ${r.name}` }));

    // Опции для складов
    const locationOptions = locations.map(l => ({ value: l.id, label: l.name }));

    return (
        <Modal show={show} onHide={onHide} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование списания' : 'Новое списание товаров'}</Modal.Title>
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
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Причина списания*</Form.Label>
                            <SelectSearch
                                options={reasonOptions}
                                value={form.reasonId}
                                onChange={(val) => handleFormChange('reasonId', val)}
                                placeholder="Выберите причину"
                                isDisabled={loading}
                            />
                            {errors.reasonId && <div className="text-danger small">{errors.reasonId}</div>}
                        </Form.Group>
                    </Col>
                </Row>

                <Row className="mb-3">
                    <Col md={12}>
                        <Form.Group>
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
                    </Col>
                </Row>

                <h6 className="mt-3">Товары</h6>
                <div className="table-responsive" style={{ overflow: 'visible' }}> {/* <-- добавляем для видимости меню */}
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th style={{ width: '35%' }}>Партия*</th>
                            <th style={{ width: '25%' }}>Ед. изм.*</th>
                            <th style={{ width: '25%' }}>Кол-во*</th>
                            <th style={{ width: '5%' }}></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => {
                            const errorLotId = errors[`line_${idx}_lotId`];
                            const errorUnitId = errors[`line_${idx}_unitId`];
                            const errorQuantity = errors[`line_${idx}_quantity`];

                            // Опции для лотов
                            const lotOptions = lots.map(lot => ({
                                value: lot.id,
                                label: `${lot.item?.name || 'Без названия'} (партия ${lot.batchNumber || 'без номера'})`
                            }));

                            // Опции для единиц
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
                                        {errorLotId && <div className="text-danger small">{errorLotId}</div>}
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
                                        {errorUnitId && <div className="text-danger small">{errorUnitId}</div>}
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
                                            isInvalid={!!errorQuantity}
                                        />
                                        {errorQuantity && <div className="text-danger small">{errorQuantity}</div>}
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

                <Row className="mt-3">
                    <Col>
                        <span>Кол-во товаров: <strong>{lines.reduce((acc, l) => acc + (Number(l.quantity) || 0), 0)}</strong></span>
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

export default DisposalModal;