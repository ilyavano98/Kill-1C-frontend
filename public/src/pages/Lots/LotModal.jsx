import React, { useState, useEffect, useMemo } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import SelectSearch from "../../components/SelectSearch/SelectSearch";


const LotModal = ({
                      show,
                      onHide,
                      editing,
                      form,
                      setForm,
                      items,
                      onSave,
                      loading,
                  }) => {
    const [errors, setErrors] = useState({});

    // Находим выбранный товар
    const selectedItem = useMemo(
        () => items.find((i) => i.id === Number(form.itemId)) || null,
        [items, form.itemId]
    );

    const trackingType = selectedItem?.trackingType || 'QUANTITY';

    // При смене товара — если новый товар не поддерживает текущий тип номера,
    // очищаем ненужные поля
    useEffect(() => {
        if (!selectedItem) return;
        const updates = {};
        if (trackingType === 'QUANTITY') {
            // Партия для такого товара невозможна — просто ничего не делаем,
            // валидация запретит сохранение
        }
        if (trackingType !== 'BATCH' && trackingType !== 'BATCH_AND_SERIAL') {
            updates.batchNumber = '';
        }
        if (trackingType !== 'SERIAL' && trackingType !== 'BATCH_AND_SERIAL') {
            updates.serialNumber = '';
        }
        if (Object.keys(updates).length > 0) {
            setForm((prev) => ({ ...prev, ...updates }));
        }
    }, [trackingType, selectedItem, setForm]);

    // --- Валидация ---
    const validate = () => {
        const newErrors = {};

        if (!form.itemId) newErrors.itemId = 'Выберите товар';

        if (trackingType === 'QUANTITY') {
            newErrors.itemId = 'Для этого товара партии не используются';
        }

        if (trackingType === 'BATCH' || trackingType === 'BATCH_AND_SERIAL') {
            if (!form.batchNumber || !form.batchNumber.trim()) {
                newErrors.batchNumber = 'Введите номер партии';
            }
        }

        if (trackingType === 'SERIAL' || trackingType === 'BATCH_AND_SERIAL') {
            if (!form.serialNumber || !form.serialNumber.trim()) {
                newErrors.serialNumber = 'Введите серийный номер';
            }
        }

        if (!form.expiresAt) {
            newErrors.expiresAt = 'Укажите срок годности';
        } else {
            // Дата не может быть в прошлом
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const exp = new Date(form.expiresAt);
            if (exp < today) {
                newErrors.expiresAt = 'Срок годности не может быть в прошлом';
            }
        }

        if (form.manufacturedAt && form.expiresAt) {
            if (new Date(form.manufacturedAt) > new Date(form.expiresAt)) {
                newErrors.manufacturedAt = 'Дата производства позже срока годности';
            }
        }

        if (form.purchasePrice !== '' && form.purchasePrice !== null) {
            const price = Number(form.purchasePrice);
            if (isNaN(price) || price < 0) {
                newErrors.purchasePrice = 'Цена должна быть неотрицательной';
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleChange = (field, value) => {
        setForm({ ...form, [field]: value });
        if (errors[field]) {
            setErrors((prev) => ({ ...prev, [field]: null }));
        }
    };

    const handleSave = () => {
        if (validate()) {
            onSave(form);
        }
    };

    const itemOptions = items
        .filter((i) => i.active !== false)
        .map((i) => ({
            value: i.id,
            label: `${i.name}${i.sku ? ` (${i.sku})` : ''}`,
        }));

    // Что показывать в полях
    const showBatchNumber = trackingType === 'BATCH' || trackingType === 'BATCH_AND_SERIAL';
    const showSerialNumber = trackingType === 'SERIAL' || trackingType === 'BATCH_AND_SERIAL';
    const isQuantityOnly = trackingType === 'QUANTITY' && selectedItem;

    return (
        <Modal show={show} onHide={onHide} size="lg">
            <Modal.Header closeButton>
                <Modal.Title>{editing ? 'Редактирование партии' : 'Новая партия'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {/* Товар */}
                <Form.Group className="mb-3">
                    <Form.Label>Товар*</Form.Label>
                    <SelectSearch
                        options={itemOptions}
                        value={form.itemId || null}
                        onChange={(val) => handleChange('itemId', val)}
                        placeholder="Выберите товар"
                        isDisabled={loading || !!editing}
                    />
                    {errors.itemId && <div className="text-danger small">{errors.itemId}</div>}
                    {selectedItem && (
                        <Form.Text className="text-muted">
                            Тип учёта:{' '}
                            <strong>
                                {trackingType === 'QUANTITY' && 'Количественный'}
                                {trackingType === 'BATCH' && 'Партионный'}
                                {trackingType === 'SERIAL' && 'Серийный'}
                                {trackingType === 'BATCH_AND_SERIAL' && 'Партионно-серийный'}
                            </strong>
                        </Form.Text>
                    )}
                    {isQuantityOnly && (
                        <div className="text-warning small mt-1">
                            Этот товар не использует партии. Выберите товар с типом «Партионный»,
                            «Серийный» или «Партионно-серийный».
                        </div>
                    )}
                </Form.Group>

                <Row className="mb-3">
                    {showBatchNumber && (
                        <Col md={showSerialNumber ? 6 : 12}>
                            <Form.Group>
                                <Form.Label>Номер партии*</Form.Label>
                                <Form.Control
                                    type="text"
                                    value={form.batchNumber || ''}
                                    onChange={(e) => handleChange('batchNumber', e.target.value)}
                                    isInvalid={!!errors.batchNumber}
                                    placeholder="Например: SH-2026-07"
                                />
                                <Form.Control.Feedback type="invalid">
                                    {errors.batchNumber}
                                </Form.Control.Feedback>
                            </Form.Group>
                        </Col>
                    )}

                    {showSerialNumber && (
                        <Col md={showBatchNumber ? 6 : 12}>
                            <Form.Group>
                                <Form.Label>Серийный номер*</Form.Label>
                                <Form.Control
                                    type="text"
                                    value={form.serialNumber || ''}
                                    onChange={(e) => handleChange('serialNumber', e.target.value)}
                                    isInvalid={!!errors.serialNumber}
                                    placeholder="Например: UNIFORM-0001"
                                />
                                <Form.Control.Feedback type="invalid">
                                    {errors.serialNumber}
                                </Form.Control.Feedback>
                            </Form.Group>
                        </Col>
                    )}
                </Row>

                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Дата производства</Form.Label>
                            <Form.Control
                                type="date"
                                value={form.manufacturedAt || ''}
                                onChange={(e) => handleChange('manufacturedAt', e.target.value)}
                                isInvalid={!!errors.manufacturedAt}
                            />
                            <Form.Control.Feedback type="invalid">
                                {errors.manufacturedAt}
                            </Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Срок годности*</Form.Label>
                            <Form.Control
                                type="date"
                                value={form.expiresAt || ''}
                                onChange={(e) => handleChange('expiresAt', e.target.value)}
                                isInvalid={!!errors.expiresAt}
                            />
                            <Form.Control.Feedback type="invalid">
                                {errors.expiresAt}
                            </Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                </Row>

                <Row className="mb-2">
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Закупочная цена, ₽</Form.Label>
                            <Form.Control
                                type="number"
                                min="0"
                                step="0.01"
                                value={form.purchasePrice ?? ''}
                                onChange={(e) => handleChange('purchasePrice', e.target.value)}
                                isInvalid={!!errors.purchasePrice}
                                placeholder="0.00"
                            />
                            <Form.Control.Feedback type="invalid">
                                {errors.purchasePrice}
                            </Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                </Row>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onHide} disabled={loading}>
                    Отмена
                </Button>
                <Button
                    variant="primary"
                    onClick={handleSave}
                    disabled={loading || isQuantityOnly}
                >
                    {loading ? 'Сохранение...' : 'Сохранить'}
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default LotModal;