import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';
import { validateField } from '../../utils/validation';
import SelectSearch from '../../components/SelectSearch/SelectSearch';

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
    const [errors, setErrors] = useState({});

    useEffect(() => {
        setLines(form.lines || []);
    }, [form.lines]);

    // --- Строки документа ---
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
            newErrors.lines = 'Добавьте хотя бы одну строку';
            hasError = true;
        } else {
            lines.forEach((line, idx) => {
                ['priceTypeId', 'subjectType', 'subjectId', 'minimumQuantity', 'price'].forEach(field => {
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
                // categoryId и unitId необязательны, поэтому не проверяем
            });
        }

        setErrors(newErrors);
        return !hasError;
    };

    const handleSave = () => {
        if (validateForm()) {
            const payload = {
                effectiveDate: form.effectiveDate,
                comment: form.comment || '',
                lines: lines.map(l => ({
                    priceTypeId: Number(l.priceTypeId),
                    subjectType: l.subjectType,
                    subjectId: Number(l.subjectId),
                    categoryId: l.categoryId ? Number(l.categoryId) : null,
                    unitId: l.unitId ? Number(l.unitId) : null,
                    minimumQuantity: Number(l.minimumQuantity),
                    price: Number(l.price),
                })),
            };
            onSave(payload);
        }
    };

    // --- Конфигурация полей формы ---
    const formFields = [
        { key: 'effectiveDate', fieldType: 'date', label: 'Дата действия', required: true },
        { key: 'comment', fieldType: 'text', label: 'Комментарий', required: false },
    ];

    // --- Конфигурация полей строк ---
    const lineFields = [
        { key: 'priceTypeId', fieldType: 'select', label: 'Вид цены', required: true },
        { key: 'subjectType', fieldType: 'select', label: 'Тип объекта', required: true },
        { key: 'subjectId', fieldType: 'select', label: 'Объект', required: true },
        { key: 'categoryId', fieldType: 'select', label: 'Категория', required: false },
        { key: 'unitId', fieldType: 'select', label: 'Ед. изм.', required: false },
        { key: 'minimumQuantity', fieldType: 'number', label: 'Мин. кол-во', required: true, min: 1 },
        { key: 'price', fieldType: 'number', label: 'Цена', required: true, min: 0 },
    ];

    // Получение списка объектов в зависимости от subjectType
    const getSubjectOptions = (subjectType) => {
        if (subjectType === 'SERVICE') {
            return services.map(s => ({ value: s.id, label: s.name }));
        }
        return items.map(i => ({ value: i.id, label: i.name }));
    };

    // Опции для селектов
    const priceTypeOptions = priceTypes.map(pt => ({ value: pt.id, label: pt.name }));
    const subjectTypeOptions = [
        { value: 'SERVICE', label: 'Услуга' },
        { value: 'INVENTORY_ITEM', label: 'Товар' },
    ];
    const categoryOptions = pricingCategories.map(c => ({ value: c.id, label: c.name }));
    const unitOptions = units.map(u => ({ value: u.id, label: u.name }));

    return (
        <Modal show={show} onHide={onHide} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование документа' : 'Новый документ'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Дата действия*</Form.Label>
                            <Form.Control
                                type="date"
                                value={form.effectiveDate || ''}
                                onChange={(e) => handleFormChange('effectiveDate', e.target.value)}
                                onBlur={(e) => handleBlur('effectiveDate', e.target.value)}
                                isInvalid={!!errors.effectiveDate}
                            />
                            <Form.Control.Feedback type="invalid">{errors.effectiveDate}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Комментарий</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.comment || ''}
                                onChange={(e) => handleFormChange('comment', e.target.value)}
                                onBlur={(e) => handleBlur('comment', e.target.value)}
                                isInvalid={!!errors.comment}
                            />
                            <Form.Control.Feedback type="invalid">{errors.comment}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                </Row>

                <h6 className="mt-3">Строки документа</h6>
                <div className="table-responsive" style={{ overflow: 'visible' }}>
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th>Вид цены*</th>
                            <th>Тип объекта*</th>
                            <th>Объект*</th>
                            <th>Категория</th>
                            <th>Ед. изм.</th>
                            <th>Мин. кол-во*</th>
                            <th>Цена*</th>
                            <th></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => {
                            const errPriceType = errors[`line_${idx}_priceTypeId`];
                            const errSubjectType = errors[`line_${idx}_subjectType`];
                            const errSubjectId = errors[`line_${idx}_subjectId`];
                            const errMinQty = errors[`line_${idx}_minimumQuantity`];
                            const errPrice = errors[`line_${idx}_price`];

                            // Опции для объекта (зависят от выбранного subjectType)
                            const subjectOptions = getSubjectOptions(line.subjectType);

                            return (
                                <tr key={idx}>
                                    <td>
                                        <SelectSearch
                                            options={priceTypeOptions}
                                            value={line.priceTypeId}
                                            onChange={(val) => handleLineChange(idx, 'priceTypeId', val)}
                                            placeholder="Выберите вид"
                                            isDisabled={loading}
                                            className="select-sm"
                                        />
                                        {errPriceType && <div className="text-danger small">{errPriceType}</div>}
                                    </td>
                                    <td>
                                        <SelectSearch
                                            options={subjectTypeOptions}
                                            value={line.subjectType}
                                            onChange={(val) => handleLineChange(idx, 'subjectType', val)}
                                            placeholder="Выберите тип"
                                            isDisabled={loading}
                                            className="select-sm"
                                        />
                                        {errSubjectType && <div className="text-danger small">{errSubjectType}</div>}
                                    </td>
                                    <td>
                                        <SelectSearch
                                            options={subjectOptions}
                                            value={line.subjectId}
                                            onChange={(val) => handleLineChange(idx, 'subjectId', val)}
                                            placeholder="Выберите объект"
                                            isDisabled={loading || !line.subjectType}
                                            className="select-sm"
                                        />
                                        {errSubjectId && <div className="text-danger small">{errSubjectId}</div>}
                                    </td>
                                    <td>
                                        <SelectSearch
                                            options={categoryOptions}
                                            value={line.categoryId}
                                            onChange={(val) => handleLineChange(idx, 'categoryId', val)}
                                            placeholder="Не выбрана"
                                            isDisabled={loading}
                                            className="select-sm"
                                        />
                                    </td>
                                    <td>
                                        <SelectSearch
                                            options={unitOptions}
                                            value={line.unitId}
                                            onChange={(val) => handleLineChange(idx, 'unitId', val)}
                                            placeholder="Не выбрана"
                                            isDisabled={loading}
                                            className="select-sm"
                                        />
                                    </td>
                                    <td>
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={line.minimumQuantity || 1}
                                            onChange={(e) => handleLineChange(idx, 'minimumQuantity', e.target.value)}
                                            onBlur={(e) => handleLineBlur(idx, 'minimumQuantity', e.target.value)}
                                            isInvalid={!!errMinQty}
                                        />
                                        {errMinQty && <div className="text-danger small">{errMinQty}</div>}
                                    </td>
                                    <td>
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={line.price || 0}
                                            onChange={(e) => handleLineChange(idx, 'price', e.target.value)}
                                            onBlur={(e) => handleLineBlur(idx, 'price', e.target.value)}
                                            isInvalid={!!errPrice}
                                        />
                                        {errPrice && <div className="text-danger small">{errPrice}</div>}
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
                                <td colSpan="8" className="text-center text-muted">Нет строк</td>
                            </tr>
                        )}
                        </tbody>
                    </Table>
                    {errors.lines && <div className="text-danger">{errors.lines}</div>}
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