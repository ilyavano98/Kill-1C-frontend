import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table } from 'react-bootstrap';
import { validateField } from '../../utils/validation';
import SelectSearch from "../../components/SelectSearch/SelectSearch";
import { useBarcodeScanner } from "../../hooks/useBarcodeScanner";
import LotModal from '../Lots/LotModal';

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
                          onCreateLot,    // функция создания партии через API (передаётся из Receipts.jsx)
                          onLotCreated,   // колбэк уведомления родителя о созданной партии
                          loading,
                      }) => {
    const [lines, setLines] = useState(form.lines || []);
    const [errors, setErrors] = useState({});

    // === Создание партии на лету ===
    const [showLotCreator, setShowLotCreator] = useState(false);
    const [lotCreatorRowIndex, setLotCreatorRowIndex] = useState(null);
    const [lotSaving, setLotSaving] = useState(false);
    const [lotForm, setLotForm] = useState({
        itemId: '',
        batchNumber: '',
        serialNumber: '',
        manufacturedAt: '',
        expiresAt: '',
        purchasePrice: '',
    });

    useEffect(() => {
        setLines(form.lines || []);
    }, [form.lines]);

    // --- Строки поступления ---
    const addLine = () => {
        setLines([
            ...lines,
            {
                lotId: '',
                unitId: '',
                quantity: 1,
                price: '',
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

        // Если меняем партию — сбрасываем unitId (единица зависит от товара)
        if (field === 'lotId') {
            line.unitId = '';
        }

        newLines[index] = line;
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

    // === Партия: открытие/сохранение ===
    const openLotCreator = (rowIndex) => {
        setLotCreatorRowIndex(rowIndex);
        setLotForm({
            itemId: '',
            batchNumber: '',
            serialNumber: '',
            manufacturedAt: '',
            expiresAt: '',
            purchasePrice: '',
        });
        setShowLotCreator(true);
    };

    const handleLotSave = async (payload) => {
        if (typeof onCreateLot !== 'function') {
            console.warn('onCreateLot не передан из Receipts.jsx');
            return;
        }
        setLotSaving(true);
        try {
            const newLot = await onCreateLot({
                itemId: Number(payload.itemId),
                batchNumber: payload.batchNumber || null,
                serialNumber: payload.serialNumber || null,
                manufacturedAt: payload.manufacturedAt || null,
                expiresAt: payload.expiresAt,
                purchasePrice:
                    payload.purchasePrice !== '' && payload.purchasePrice !== null
                        ? Number(payload.purchasePrice)
                        : null,
            });

            // Уведомляем родителя — пусть обновит список партий
            if (typeof onLotCreated === 'function' && newLot) {
                onLotCreated(newLot);
            }

            // Подставляем новый lotId в нужную строку
            if (lotCreatorRowIndex !== null && newLot?.id) {
                const newLines = [...lines];
                newLines[lotCreatorRowIndex] = {
                    ...newLines[lotCreatorRowIndex],
                    lotId: newLot.id,
                    unitId: '',
                };
                setLines(newLines);
            }

            setShowLotCreator(false);
            setLotCreatorRowIndex(null);
        } catch (e) {
            console.error('LOT CREATE ERROR:', e);
        } finally {
            setLotSaving(false);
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
                ['lotId', 'unitId', 'quantity', 'categoryId'].forEach(field => {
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
                comment: form.comment || '',
                createdAt: form.createdAt || new Date().toISOString().slice(0, 10),
                operationDate: form.operationDate || new Date().toISOString().slice(0, 10),
                lines: lines.map(line => {
                    const item = {
                        lotId: Number(line.lotId),
                        unitId: Number(line.unitId),
                        quantity: Number(line.quantity),
                        categoryId: Number(line.categoryId),
                    };
                    if (line.price !== '' && line.price !== null && line.price !== undefined) {
                        item.price = Number(line.price);
                    }
                    return item;
                }),
            };
            onSave(payload);
        }
    };

    // --- Конфигурация полей формы ---
    const formFields = [
        { key: 'locationId', fieldType: 'select', label: 'Склад', required: true },
        { key: 'createdAt', fieldType: 'date', label: 'Дата создания', required: true },
        { key: 'operationDate', fieldType: 'date', label: 'Дата операции', required: true },
        { key: 'comment', fieldType: 'text', label: 'Комментарий', required: false },
    ];

    // --- Конфигурация полей строк ---
    const lineFields = [
        { key: 'lotId', fieldType: 'select', label: 'Партия', required: true },
        { key: 'unitId', fieldType: 'select', label: 'Ед. изм.', required: true },
        { key: 'quantity', fieldType: 'number', label: 'Кол-во', required: true, min: 0.01 },
        { key: 'price', fieldType: 'number', label: 'Цена', required: false, min: 0 },
        { key: 'categoryId', fieldType: 'select', label: 'Категория', required: true },
    ];

    // Доступные единицы для строки
    const getAvailableUnits = (line) => {
        if (!line.lotId) return [];
        const selectedLot = lots.find(l => l.id === Number(line.lotId));
        if (!selectedLot) return [];
        // Используем item?.id, т.к. lot.item — вложенный объект
        const itemId = selectedLot.item?.id || selectedLot.itemId;
        return units.filter(u => u.itemId === itemId);
    };

    // Опции
    const locationOptions = locations.map(l => ({ value: l.id, label: l.name }));
    const categoryOptions = categories.map(c => ({ value: c.id, label: c.name }));

    // === Сканер штрихкодов ===
    const handleScan = (barcode) => {
        console.log('Отсканирован код:', barcode);
        // TODO: поиск товара в БЭК и добавление строки в `lines`
    };

    useBarcodeScanner({
        onScan: handleScan,
        enabled: show,
        minLength: 4,
    });

    return (
        <>
            <Modal show={show} onHide={onHide} size="xl">
                <Modal.Header closeButton>
                    <Modal.Title>
                        {editing ? 'Редактирование поступления' : 'Новое поступление товаров'}
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Row className="mb-3">
                        <Col md={4}>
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
                        <Col md={4}>
                            <Form.Group>
                                <Form.Label>Дата создания*</Form.Label>
                                <Form.Control
                                    type="date"
                                    value={form.createdAt || ''}
                                    onChange={(e) => handleFormChange('createdAt', e.target.value)}
                                    onBlur={(e) => handleBlur('createdAt', e.target.value)}
                                    isInvalid={!!errors.createdAt}
                                />
                                <Form.Control.Feedback type="invalid">{errors.createdAt}</Form.Control.Feedback>
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group>
                                <Form.Label>Дата операции*</Form.Label>
                                <Form.Control
                                    type="date"
                                    value={form.operationDate || ''}
                                    onChange={(e) => handleFormChange('operationDate', e.target.value)}
                                    onBlur={(e) => handleBlur('operationDate', e.target.value)}
                                    isInvalid={!!errors.operationDate}
                                />
                                <Form.Control.Feedback type="invalid">{errors.operationDate}</Form.Control.Feedback>
                            </Form.Group>
                        </Col>
                    </Row>

                    <Row className="mb-3">
                        <Col md={12}>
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

                    <h6 className="mt-3">Товары</h6>
                    <div className="table-responsive" style={{ overflow: 'visible' }}>
                        <Table striped bordered hover>
                            <thead>
                            <tr>
                                <th style={{ width: '24%' }}>Партия*</th>
                                <th style={{ width: '13%' }}>Ед. изм.*</th>
                                <th style={{ width: '10%' }}>Кол-во*</th>
                                <th style={{ width: '13%' }}>Цена</th>
                                <th style={{ width: '13%' }}>Сумма</th>
                                <th style={{ width: '14%' }}>Категория*</th>
                                <th style={{ width: '8%' }}></th>
                            </tr>
                            </thead>
                            <tbody>
                            {lines.map((line, idx) => {
                                const sum = (Number(line.quantity) || 0) * (Number(line.price) || 0);
                                const errorLotId = errors[`line_${idx}_lotId`];
                                const errorUnitId = errors[`line_${idx}_unitId`];
                                const errorQuantity = errors[`line_${idx}_quantity`];
                                const errorPrice = errors[`line_${idx}_price`];
                                const errorCategoryId = errors[`line_${idx}_categoryId`];

                                const lotOptions = lots.map(lot => ({
                                    value: lot.id,
                                    label: `${lot.item?.name || 'Без названия'} (партия ${
                                        lot.batchNumber || lot.serialNumber || 'без номера'
                                    })`,
                                }));

                                const unitOptions = getAvailableUnits(line).map(u => ({
                                    value: u.id,
                                    label: u.name,
                                }));

                                return (
                                    <tr key={idx}>
                                        <td>
                                            <div className="d-flex gap-1 align-items-start">
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <SelectSearch
                                                        options={lotOptions}
                                                        value={line.lotId}
                                                        onChange={(val) => handleLineChange(idx, 'lotId', val)}
                                                        placeholder="Выберите партию"
                                                        isDisabled={loading}
                                                        className="select-sm"
                                                    />
                                                    {errorLotId && <div className="text-danger small">{errorLotId}</div>}
                                                </div>
                                                <Button
                                                    variant="outline-primary"
                                                    size="sm"
                                                    onClick={() => openLotCreator(idx)}
                                                    title="Создать новую партию"
                                                    disabled={loading}
                                                    style={{
                                                        padding: '0.25rem 0.5rem',
                                                        fontSize: '1rem',
                                                        lineHeight: 1,
                                                        flexShrink: 0,
                                                        height: 31,
                                                    }}
                                                >
                                                    +
                                                </Button>
                                            </div>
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
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={line.price ?? ''}
                                                onChange={(e) => handleLineChange(idx, 'price', e.target.value)}
                                                onBlur={(e) => handleLineBlur(idx, 'price', e.target.value)}
                                                isInvalid={!!errorPrice}
                                                placeholder="из партии"
                                            />
                                            {errorPrice && <div className="text-danger small">{errorPrice}</div>}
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
                                            <SelectSearch
                                                options={categoryOptions}
                                                value={line.categoryId}
                                                onChange={(val) => handleLineChange(idx, 'categoryId', val)}
                                                placeholder="Выберите категорию"
                                                isDisabled={loading}
                                                className="select-sm"
                                            />
                                            {errorCategoryId && <div className="text-danger small">{errorCategoryId}</div>}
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
                                    <td colSpan="7" className="text-center text-muted">Нет товаров</td>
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
                        <Col md={6}>
              <span>
                Кол-во товаров:{' '}
                  <strong>{lines.reduce((acc, l) => acc + (Number(l.quantity) || 0), 0)}</strong>
              </span>
                        </Col>
                        <Col md={6} className="text-end">
              <span>
                Итого:{' '}
                  <strong>
                  {lines
                      .reduce(
                          (acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.price) || 0),
                          0
                      )
                      .toFixed(2)}{' '}
                      ₽
                </strong>
              </span>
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

            {/* Модалка создания партии — рендерится поверх основной */}
            <LotModal
                show={showLotCreator}
                onHide={() => {
                    setShowLotCreator(false);
                    setLotCreatorRowIndex(null);
                }}
                editing={null}
                form={lotForm}
                setForm={setLotForm}
                items={items}
                onSave={handleLotSave}
                loading={lotSaving}
            />
        </>
    );
};

export default ReceiptModal;