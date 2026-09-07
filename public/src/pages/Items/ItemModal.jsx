import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import { validateField } from '../../utils/validation';
import CreatableSelect from 'react-select/creatable';
import './ItemModal.css';

const ItemModal = ({
                       show,
                       onHide,
                       editing,
                       form,
                       setForm,
                       categories,
                       units,
                       onSave,
                       onUnitCreated,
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

    // Обработчик изменения единиц (мультиселект)
    const handleUnitsChange = (selectedOptions) => {
        const selectedIds = selectedOptions ? selectedOptions.map(opt => opt.value) : [];
        setForm({ ...form, units: selectedIds });
        if (errors.units) {
            setErrors(prev => ({ ...prev, units: null }));
        }
    };

    // Обработчик создания новой единицы
    const handleCreateUnit = async (inputValue) => {
        if (!inputValue || inputValue.trim() === '') return;

        // Проверяем, не существует ли уже единица с таким именем
        const existing = units.find(u => u.name.toLowerCase() === inputValue.trim().toLowerCase());
        if (existing) {
            // Если существует, просто добавляем её в выбранные
            const newSelected = [...(form.units || []), existing.id];
            setForm({ ...form, units: newSelected });
            return;
        }

        // Создаём новую единицу через проп
        try {
            const newUnit = await onUnitCreated({
                name: inputValue.trim(),
                multiplier: 1,
                baseUnit: false,
                forSale: true,
                forWriteOff: true,
            });
            if (newUnit && newUnit.id) {
                const newSelected = [...(form.units || []), newUnit.id];
                setForm({ ...form, units: newSelected });
            }
        } catch (error) {
            console.error('Ошибка создания единицы:', error);
            // Можно добавить уведомление через родителя
        }
    };

    // --- Валидация всей формы ---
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

        if (!form.units || form.units.length === 0) {
            newErrors.units = 'Выберите хотя бы одну единицу измерения';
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

    // --- Конфигурация полей для валидации ---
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

    // Опции для селекта единиц
    const unitOptions = units.map(u => ({
        value: u.id,
        label: `${u.name} (коэф. ${u.multiplier})`,
    }));

    // Текущие выбранные значения (для react-select)
    const selectedUnitIds = form.units || [];
    const selectedValues = unitOptions.filter(opt => selectedUnitIds.includes(opt.value));

    return (
        <Modal show={show} onHide={onHide} size="lg" className="item-modal">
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
                            <Form.Select
                                value={form.categoryId || ''}
                                onChange={(e) => handleFormChange('categoryId', e.target.value)}
                                onBlur={(e) => handleBlur('categoryId', e.target.value)}
                                isInvalid={!!errors.categoryId}
                            >
                                <option value="">Выберите категорию</option>
                                {categories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                ))}
                            </Form.Select>
                            <Form.Control.Feedback type="invalid">{errors.categoryId}</Form.Control.Feedback>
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

                {/* === Единицы измерения === */}
                <Form.Group className="mb-3">
                    <Form.Label>Единицы измерения*</Form.Label>
                    <CreatableSelect
                        isMulti
                        options={unitOptions}
                        value={selectedValues}
                        onChange={handleUnitsChange}
                        onCreateOption={handleCreateUnit}
                        placeholder="Выберите или создайте единицу..."
                        isDisabled={loading}
                        formatCreateLabel={(inputValue) => `Создать "${inputValue}"`}
                        noOptionsMessage={() => 'Введите текст для создания'}
                        styles={{
                            menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                            menu: (base) => ({ ...base, zIndex: 9999 }),
                        }}
                    />
                    {errors.units && (
                        <div className="text-danger" style={{ fontSize: '0.875rem' }}>{errors.units}</div>
                    )}
                    <Form.Text className="text-muted">
                        Можно выбрать существующую или создать новую, введя название и нажав Enter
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