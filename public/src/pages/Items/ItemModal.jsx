import React, { useState, useEffect, useCallback } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';
import { validateField } from '../../utils/validation';
import SelectSearch from "../../components/SelectSearch/SelectSearch";


const ItemModal = ({
                       show,
                       onHide,
                       editing,
                       form,
                       setForm,
                       categories,
                       unitTypes,
                       onSave,
                       loading,
                   }) => {
    const [errors, setErrors] = useState({});

    // --- Обработчики формы ---
    const handleFormChange = (field, value) => {
        setForm({ ...form, [field]: value });
        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: null }));
        }
    };

    const handleBlur = (field, value) => {
        const fieldConfig = fields.find(f => f.key === field);
        if (fieldConfig) {
            const error = validateField(fieldConfig, value);
            setErrors(prev => ({ ...prev, [field]: error }));
        }
    };

    // ---------- ЕДИНИЦЫ ИЗМЕРЕНИЯ ----------
    const units = form.units || [];

    const addUnit = () => {
        setForm({
            ...form,
            units: [
                ...units,
                {
                    id: null, // null = новая единица
                    typeId: '',
                    name: '',
                    multiplier: 1,
                    baseUnit: units.length === 0, // первая автоматически базовая
                    availableForSale: true,
                    availableForWriteOff: true,
                },
            ],
        });
    };

    const removeUnit = (index) => {
        const newUnits = units.filter((_, i) => i !== index);
        setForm({ ...form, units: newUnits });
    };

    const updateUnit = (index, field, value) => {
        const newUnits = [...units];
        let nextUnit = { ...newUnits[index], [field]: value };

        // Если отмечаем baseUnit=true — снимаем со всех остальных и ставим multiplier=1
        if (field === 'baseUnit' && value === true) {
            newUnits.forEach((u, i) => {
                if (i !== index) newUnits[i] = { ...u, baseUnit: false };
            });
            nextUnit.multiplier = 1;
        }

        // Если multiplier != 1 — не может быть базовой
        if (field === 'multiplier' && Number(value) !== 1 && nextUnit.baseUnit) {
            nextUnit.baseUnit = false;
        }

        newUnits[index] = nextUnit;
        setForm({ ...form, units: newUnits });
    };

    // ---------- ВАЛИДАЦИЯ ЕДИНИЦ ----------
    const validateUnits = () => {
        const newErrors = {};

        if (units.length === 0) {
            newErrors.units = 'Добавьте хотя бы одну единицу измерения';
            return newErrors;
        }

        let hasBase = false;
        let baseCount = 0;

        units.forEach((u, idx) => {
            if (!u.typeId) newErrors[`unit_${idx}_typeId`] = 'Выберите тип';
            if (!u.name || !u.name.trim()) newErrors[`unit_${idx}_name`] = 'Введите название';
            if (!u.multiplier || Number(u.multiplier) <= 0) {
                newErrors[`unit_${idx}_multiplier`] = 'Должно быть > 0';
            }
            if (u.baseUnit) {
                hasBase = true;
                baseCount++;
                if (Number(u.multiplier) !== 1) {
                    newErrors[`unit_${idx}_multiplier`] = 'Базовая единица должна иметь множитель 1';
                }
            }
        });

        if (baseCount > 1) {
            newErrors.units = 'Базовая единица может быть только одна';
        } else if (!hasBase) {
            newErrors.units = 'Отметьте одну единицу как базовую';
        }

        return newErrors;
    };

    // ---------- ВАЛИДАЦИЯ ФОРМЫ ----------
    const validateForm = () => {
        const newErrors = {};
        let hasError = false;

        fields.forEach(f => {
            const value = form[f.key] ?? '';
            const error = validateField(f, value);
            if (error) {
                newErrors[f.key] = error;
                hasError = true;
            }
        });

        const unitErrors = validateUnits();
        if (Object.keys(unitErrors).length > 0) {
            Object.assign(newErrors, unitErrors);
            hasError = true;
        }

        setErrors(newErrors);
        return !hasError;
    };

    const handleSave = () => {
        if (validateForm()) {
            onSave(form);
        }
    };

    // ---------- КОНФИГ ПОЛЕЙ ----------
    const fields = [
        { key: 'name', fieldType: 'text', label: 'Наименование*', required: true },
        { key: 'sku', fieldType: 'text', label: 'Артикул', required: false },
        { key: 'brand', fieldType: 'text', label: 'Бренд', required: false },
        { key: 'categoryId', fieldType: 'select', label: 'Категория', required: false },
        { key: 'trackingType', fieldType: 'select', label: 'Тип учёта', required: true },
        { key: 'barcode', fieldType: 'text', label: 'Штрихкод', required: false },
        { key: 'price', fieldType: 'number', label: 'Цена продажи, ₽*', required: true, min: 0 },
        { key: 'itemType', fieldType: 'select', label: 'Тип товара', required: true },
        { key: 'minimumStock', fieldType: 'number', label: 'Критический остаток', required: false, min: 0 },
        { key: 'vatRate', fieldType: 'number', label: 'Ставка НДС, %', required: false, min: 0 },
        { key: 'vatAmount', fieldType: 'number', label: 'Размер НДС, ₽', required: false, min: 0 },
        { key: 'receiptName', fieldType: 'text', label: 'Название в чеке', required: false },
        { key: 'comment', fieldType: 'text', label: 'Комментарий', required: false },
        { key: 'isMarked', fieldType: 'checkbox', label: 'Маркированная продукция', required: false },
    ];

    // Опции типов единиц
    const unitTypeOptions = unitTypes.map(t => ({ value: t.id, label: `${t.name} (${t.code})` }));

    return (
        <Modal show={show} onHide={onHide} size="xl" className="item-modal">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование товара' : 'Новый товар'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {/* === Наименование === */}
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Наименование*</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.name || ''}
                                onChange={(e) => handleFormChange('name', e.target.value)}
                                onBlur={(e) => handleBlur('name', e.target.value)}
                                isInvalid={!!errors.name}
                            />
                            <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Артикул</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.sku || ''}
                                onChange={(e) => handleFormChange('sku', e.target.value)}
                                onBlur={(e) => handleBlur('sku', e.target.value)}
                                isInvalid={!!errors.sku}
                            />
                            <Form.Control.Feedback type="invalid">{errors.sku}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                </Row>

                {/* === Бренд и Категория === */}
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Бренд</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.brand || ''}
                                onChange={(e) => handleFormChange('brand', e.target.value)}
                                onBlur={(e) => handleBlur('brand', e.target.value)}
                                isInvalid={!!errors.brand}
                            />
                            <Form.Control.Feedback type="invalid">{errors.brand}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Категория</Form.Label>
                            <SelectSearch
                                options={categories.map(c => ({ value: c.id, label: c.name }))}
                                value={form.categoryId || null}
                                onChange={(val) => handleFormChange('categoryId', val)}
                                placeholder="Выберите категорию"
                                isDisabled={loading}
                            />
                            {errors.categoryId && <div className="text-danger small">{errors.categoryId}</div>}
                        </Form.Group>
                    </Col>
                </Row>

                {/* === Тип учёта и Штрихкод === */}
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Тип учёта (Серия)*</Form.Label>
                            <Form.Select
                                value={form.trackingType || 'QUANTITY'}
                                onChange={(e) => handleFormChange('trackingType', e.target.value)}
                                onBlur={(e) => handleBlur('trackingType', e.target.value)}
                                isInvalid={!!errors.trackingType}
                            >
                                <option value="QUANTITY">Количественный</option>
                                <option value="BATCH">Партионный</option>
                                <option value="SERIAL">Серийный</option>
                                <option value="BATCH_AND_SERIAL">Партионно-серийный</option>
                            </Form.Select>
                            <Form.Control.Feedback type="invalid">{errors.trackingType}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Штрихкод</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.barcode || ''}
                                onChange={(e) => handleFormChange('barcode', e.target.value)}
                                onBlur={(e) => handleBlur('barcode', e.target.value)}
                                isInvalid={!!errors.barcode}
                            />
                            <Form.Control.Feedback type="invalid">{errors.barcode}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                </Row>

                {/* === Цена продажи и Тип товара === */}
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
                                onBlur={(e) => handleBlur('price', e.target.value)}
                                isInvalid={!!errors.price}
                            />
                            <Form.Control.Feedback type="invalid">{errors.price}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Тип товара</Form.Label>
                            <Form.Select
                                value={form.itemType || 'PRODUCT'}
                                onChange={(e) => handleFormChange('itemType', e.target.value)}
                                onBlur={(e) => handleBlur('itemType', e.target.value)}
                                isInvalid={!!errors.itemType}
                            >
                                <option value="PRODUCT">Товар</option>
                                <option value="EQUIPMENT">Оборудование</option>
                            </Form.Select>
                            <Form.Control.Feedback type="invalid">{errors.itemType}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                </Row>

                {/* ============ ЕДИНИЦЫ ИЗМЕРЕНИЯ ============ */}
                <Form.Group className="mb-3">
                    <Form.Label className="d-flex justify-content-between align-items-center">
                        <span>Единицы измерения*</span>
                        <Button
                            variant="outline-primary"
                            size="sm"
                            onClick={addUnit}
                            disabled={loading}
                        >
                            <i className="bi bi-plus-lg me-1"></i> Добавить
                        </Button>
                    </Form.Label>

                    {units.length === 0 ? (
                        <div className="text-muted small border rounded p-3 text-center">
                            Единицы не заданы. Нажмите «Добавить», чтобы создать базовую единицу.
                        </div>
                    ) : (
                        <div className="table-responsive" style={{ overflow: 'visible' }}>
                            <Table size="sm" bordered hover className="units-table mb-2">
                                <thead>
                                <tr>
                                    <th style={{ minWidth: 150 }}>Тип*</th>
                                    <th style={{ minWidth: 140 }}>Название*</th>
                                    <th style={{ width: 90 }}>Множ.*</th>
                                    <th style={{ width: 70 }} title="Базовая единица">Баз.</th>
                                    <th style={{ width: 70 }} title="Доступна для продажи">Прод.</th>
                                    <th style={{ width: 70 }} title="Доступна для списания">Спис.</th>
                                    <th style={{ width: 40 }}></th>
                                </tr>
                                </thead>
                                <tbody>
                                {units.map((unit, idx) => {
                                    const errType = errors[`unit_${idx}_typeId`];
                                    const errName = errors[`unit_${idx}_name`];
                                    const errMult = errors[`unit_${idx}_multiplier`];
                                    return (
                                        <tr key={idx}>
                                            <td>
                                                <SelectSearch
                                                    options={unitTypeOptions}
                                                    value={unit.typeId || null}
                                                    onChange={(val) => updateUnit(idx, 'typeId', val)}
                                                    placeholder="Тип"
                                                    isDisabled={loading}
                                                    className="select-sm"
                                                />
                                                {errType && <div className="text-danger small">{errType}</div>}
                                            </td>
                                            <td>
                                                <Form.Control
                                                    size="sm"
                                                    type="text"
                                                    value={unit.name || ''}
                                                    onChange={(e) => updateUnit(idx, 'name', e.target.value)}
                                                    isInvalid={!!errName}
                                                    placeholder="Например: Коробка 20 шт."
                                                />
                                                {errName && <div className="text-danger small">{errName}</div>}
                                            </td>
                                            <td>
                                                <Form.Control
                                                    size="sm"
                                                    type="number"
                                                    min="0.0001"
                                                    step="0.01"
                                                    value={unit.multiplier ?? 1}
                                                    onChange={(e) => updateUnit(idx, 'multiplier', e.target.value)}
                                                    isInvalid={!!errMult}
                                                    disabled={unit.baseUnit}
                                                />
                                                {errMult && <div className="text-danger small">{errMult}</div>}
                                            </td>
                                            <td className="text-center">
                                                <Form.Check
                                                    type="checkbox"
                                                    checked={!!unit.baseUnit}
                                                    onChange={(e) => updateUnit(idx, 'baseUnit', e.target.checked)}
                                                    disabled={loading}
                                                />
                                            </td>
                                            <td className="text-center">
                                                <Form.Check
                                                    type="checkbox"
                                                    checked={unit.availableForSale !== false}
                                                    onChange={(e) => updateUnit(idx, 'availableForSale', e.target.checked)}
                                                    disabled={loading}
                                                />
                                            </td>
                                            <td className="text-center">
                                                <Form.Check
                                                    type="checkbox"
                                                    checked={unit.availableForWriteOff !== false}
                                                    onChange={(e) => updateUnit(idx, 'availableForWriteOff', e.target.checked)}
                                                    disabled={loading}
                                                />
                                            </td>
                                            <td className="text-center">
                                                <Button
                                                    variant="outline-danger"
                                                    size="sm"
                                                    onClick={() => removeUnit(idx)}
                                                    disabled={loading}
                                                    title="Удалить"
                                                >
                                                    ✕
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                </tbody>
                            </Table>
                        </div>
                    )}
                    {errors.units && <div className="text-danger small">{errors.units}</div>}
                    <Form.Text className="text-muted">
                        Базовая единица может быть только одна (множитель = 1)
                    </Form.Text>
                </Form.Group>

                {/* === Критический остаток, НДС === */}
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
                                onBlur={(e) => handleBlur('minimumStock', e.target.value)}
                                isInvalid={!!errors.minimumStock}
                            />
                            <Form.Control.Feedback type="invalid">{errors.minimumStock}</Form.Control.Feedback>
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
                                onBlur={(e) => handleBlur('vatRate', e.target.value)}
                                isInvalid={!!errors.vatRate}
                            />
                            <Form.Control.Feedback type="invalid">{errors.vatRate}</Form.Control.Feedback>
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
                                onBlur={(e) => handleBlur('vatAmount', e.target.value)}
                                isInvalid={!!errors.vatAmount}
                            />
                            <Form.Control.Feedback type="invalid">{errors.vatAmount}</Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                </Row>

                {/* === Название в чеке и Комментарий === */}
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Название в чеке</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.receiptName || ''}
                                onChange={(e) => handleFormChange('receiptName', e.target.value)}
                                onBlur={(e) => handleBlur('receiptName', e.target.value)}
                                isInvalid={!!errors.receiptName}
                            />
                            <Form.Control.Feedback type="invalid">{errors.receiptName}</Form.Control.Feedback>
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

                {/* === Маркированная продукция === */}
                <Form.Group className="mb-3">
                    <Form.Check
                        type="checkbox"
                        label="Маркированная продукция"
                        checked={form.isMarked || false}
                        onChange={(e) => handleFormChange('isMarked', e.target.checked)}
                        onBlur={() => handleBlur('isMarked', form.isMarked)}
                        isInvalid={!!errors.isMarked}
                    />
                    <Form.Control.Feedback type="invalid">{errors.isMarked}</Form.Control.Feedback>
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