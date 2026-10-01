import React, { useState, useEffect, useMemo } from 'react';
import { Modal, Button, Form, Row, Col, Table, Badge } from 'react-bootstrap';
import SelectSearch from '../../components/SelectSearch/SelectSearch';
import LotModal from '../Lots/LotModal';

const PurchaseReceiptModal = ({
                                  show,
                                  onHide,
                                  onExited,
                                  orders,
                                  lots,
                                  items,
                                  onCreateLot,
                                  onLotCreated,
                                  onSubmit,
                                  loading,
                              }) => {
    const [selectedOrderId, setSelectedOrderId] = useState('');
    const [form, setForm] = useState({
        operationDate: new Date().toISOString().slice(0, 10),
        supplierDocumentNumber: '',
    });
    const [lines, setLines] = useState([]);
    const [errors, setErrors] = useState({});

    // Создание партии на лету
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

    const selectedOrder = useMemo(
        () => orders.find((o) => o.id === Number(selectedOrderId)) || null,
        [orders, selectedOrderId]
    );

    // При выборе заказа — заполняем строки
    useEffect(() => {
        if (!selectedOrder) {
            setLines([]);
            return;
        }
        const newLines = (selectedOrder.lines || []).map((l) => ({
            orderLineId: l.id,
            itemId: l.itemId || l.item?.id,
            itemName: l.item || l.item?.name || `Товар #${l.itemId}`,
            remainingQuantity: l.remainingQuantity ?? l.orderedQuantity ?? 0,
            orderedQuantity: l.orderedQuantity ?? 0,
            receivedQuantity: l.receivedQuantity ?? 0,
            unitPrice: l.unitPrice ?? '',
            lotId: '',
            quantity: l.remainingQuantity ?? l.orderedQuantity ?? 0,
            actualPrice: l.unitPrice ?? '',
        }));
        setLines(newLines);
        setErrors({});
    }, [selectedOrder]);

    // Опции заказов, доступных для приёмки
    const orderOptions = orders
        .filter((o) =>
            ['APPROVED', 'SENT', 'CONFIRMED', 'PARTIALLY_RECEIVED'].includes(o.status)
        )
        .map((o) => ({
            value: o.id,
            label: `${o.number} — ${o.supplier || `Поставщик #${o.supplierId}`}${
                o.status === 'PARTIALLY_RECEIVED' ? ' (частично)' : ''
            }`,
        }));

    const updateLine = (idx, field, value) => {
        const newLines = [...lines];
        newLines[idx] = { ...newLines[idx], [field]: value };
        setLines(newLines);
        const key = `line_${idx}_${field}`;
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: null }));
    };

    const openLotCreator = (rowIndex) => {
        const line = lines[rowIndex];
        setLotCreatorRowIndex(rowIndex);
        setLotForm({
            itemId: line.itemId || '',
            batchNumber: '',
            serialNumber: '',
            manufacturedAt: '',
            expiresAt: '',
            purchasePrice: line.actualPrice || line.unitPrice || '',
        });
        setShowLotCreator(true);
    };

    const handleLotSave = async (payload) => {
        if (typeof onCreateLot !== 'function') return;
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
            if (typeof onLotCreated === 'function' && newLot) onLotCreated(newLot);

            if (lotCreatorRowIndex !== null && newLot?.id) {
                const newLines = [...lines];
                newLines[lotCreatorRowIndex] = {
                    ...newLines[lotCreatorRowIndex],
                    lotId: newLot.id,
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

    const validate = () => {
        const newErrors = {};
        let hasError = false;

        if (!selectedOrderId) {
            newErrors.orderId = 'Выберите заказ';
            hasError = true;
        }
        if (!form.operationDate) {
            newErrors.operationDate = 'Укажите дату операции';
            hasError = true;
        }

        if (lines.length === 0) {
            newErrors.lines = 'Нет позиций для приёмки';
            hasError = true;
        } else {
            lines.forEach((line, idx) => {
                if (!line.lotId) {
                    newErrors[`line_${idx}_lotId`] = 'Выберите партию';
                    hasError = true;
                }
                if (!line.quantity || Number(line.quantity) <= 0) {
                    newErrors[`line_${idx}_quantity`] = 'Кол-во > 0';
                    hasError = true;
                }
            });
        }

        setErrors(newErrors);
        return !hasError;
    };

    const handleSubmit = () => {
        if (!validate()) return;

        const payload = {
            operationDate: form.operationDate,
            supplierDocumentNumber: form.supplierDocumentNumber || null,
            lines: lines
                .filter((l) => Number(l.quantity) > 0)
                .map((l) => ({
                    orderLineId: Number(l.orderLineId),
                    lotId: Number(l.lotId),
                    quantity: Number(l.quantity),
                    actualPrice:
                        l.actualPrice !== '' &&
                        l.actualPrice !== null &&
                        l.actualPrice !== undefined
                            ? Number(l.actualPrice)
                            : null,
                })),
        };
        onSubmit(Number(selectedOrderId), payload);
    };

    const getLotOptions = (itemId) => {
        return lots
            .filter((lot) => {
                const lotItemId = lot.item?.id || lot.itemId;
                return Number(lotItemId) === Number(itemId);
            })
            .map((lot) => ({
                value: lot.id,
                label: `${lot.batchNumber || lot.serialNumber || `Партия #${lot.id}`}${
                    lot.expiresAt
                        ? ` (до ${new Date(lot.expiresAt).toLocaleDateString('ru-RU')})`
                        : ''
                }`,
            }));
    };

    return (
        <>
            <Modal show={show} onHide={onHide} onExited={onExited} size="xl">
                <Modal.Header closeButton>
                    <Modal.Title>Приёмка заказа</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Row className="mb-3">
                        <Col md={6}>
                            <Form.Group>
                                <Form.Label>Заказ*</Form.Label>
                                <SelectSearch
                                    options={orderOptions}
                                    value={selectedOrderId}
                                    onChange={(val) => setSelectedOrderId(val)}
                                    placeholder="Выберите заказ"
                                    isDisabled={loading}
                                />
                                {errors.orderId && (
                                    <div className="text-danger small">{errors.orderId}</div>
                                )}
                            </Form.Group>
                        </Col>
                        <Col md={3}>
                            <Form.Group>
                                <Form.Label>Дата операции*</Form.Label>
                                <Form.Control
                                    type="date"
                                    value={form.operationDate}
                                    onChange={(e) =>
                                        setForm({ ...form, operationDate: e.target.value })
                                    }
                                    isInvalid={!!errors.operationDate}
                                />
                                <Form.Control.Feedback type="invalid">
                                    {errors.operationDate}
                                </Form.Control.Feedback>
                            </Form.Group>
                        </Col>
                        <Col md={3}>
                            <Form.Group>
                                <Form.Label>Документ поставщика</Form.Label>
                                <Form.Control
                                    type="text"
                                    value={form.supplierDocumentNumber}
                                    onChange={(e) =>
                                        setForm({ ...form, supplierDocumentNumber: e.target.value })
                                    }
                                    placeholder="Например: УПД-481"
                                />
                            </Form.Group>
                        </Col>
                    </Row>

                    {selectedOrder && (
                        <>
                            <div className="d-flex gap-2 mb-3 flex-wrap">
                                <Badge bg="info">
                                    {selectedOrder.supplier ||
                                        `Поставщик #${selectedOrder.supplierId}`}
                                </Badge>
                                <Badge bg="secondary">
                                    {selectedOrder.location ||
                                        `Склад #${selectedOrder.locationId}`}
                                </Badge>
                                <Badge bg="light" text="dark">
                                    {selectedOrder.currency || 'RUB'}
                                </Badge>
                            </div>

                            <h6>Позиции к приёмке</h6>
                            <div className="table-responsive" style={{ overflow: 'visible' }}>
                                <Table striped bordered hover>
                                    <thead>
                                    <tr>
                                        <th style={{ width: '24%' }}>Товар</th>
                                        <th style={{ width: '22%' }}>Партия*</th>
                                        <th style={{ width: '10%' }}>Осталось</th>
                                        <th style={{ width: '12%' }}>Кол-во*</th>
                                        <th style={{ width: '14%' }}>Факт. цена</th>
                                        <th style={{ width: '12%' }}>Сумма</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {lines.map((line, idx) => {
                                        const errLot = errors[`line_${idx}_lotId`];
                                        const errQty = errors[`line_${idx}_quantity`];
                                        const sum =
                                            (Number(line.quantity) || 0) *
                                            (Number(line.actualPrice) || 0);

                                        return (
                                            <tr key={idx}>
                                                <td>
                                                    <div className="fw-semibold">{line.itemName}</div>
                                                    <div className="text-muted small">
                                                        Заказано: {line.orderedQuantity}, получено:{' '}
                                                        {line.receivedQuantity}
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="d-flex gap-1 align-items-start">
                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                            <SelectSearch
                                                                options={getLotOptions(line.itemId)}
                                                                value={line.lotId}
                                                                onChange={(val) =>
                                                                    updateLine(idx, 'lotId', val)
                                                                }
                                                                placeholder="Партия"
                                                                isDisabled={loading}
                                                                className="select-sm"
                                                            />
                                                            {errLot && (
                                                                <div className="text-danger small">
                                                                    {errLot}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <Button
                                                            variant="outline-primary"
                                                            size="sm"
                                                            onClick={() => openLotCreator(idx)}
                                                            title="Создать партию"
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
                                                <td className="text-end">
                                                    {line.remainingQuantity}
                                                </td>
                                                <td>
                                                    <Form.Control
                                                        size="sm"
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={line.quantity}
                                                        onChange={(e) =>
                                                            updateLine(idx, 'quantity', e.target.value)
                                                        }
                                                        isInvalid={!!errQty}
                                                    />
                                                    {errQty && (
                                                        <div className="text-danger small">{errQty}</div>
                                                    )}
                                                </td>
                                                <td>
                                                    <Form.Control
                                                        size="sm"
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        placeholder={line.unitPrice || '—'}
                                                        value={line.actualPrice ?? ''}
                                                        onChange={(e) =>
                                                            updateLine(idx, 'actualPrice', e.target.value)
                                                        }
                                                    />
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
                                            </tr>
                                        );
                                    })}
                                    </tbody>
                                </Table>
                                {errors.lines && (
                                    <div className="text-danger">{errors.lines}</div>
                                )}
                            </div>
                        </>
                    )}

                    {!selectedOrder && (
                        <div className="text-center text-muted py-5">
                            <i
                                className="bi bi-box-seam"
                                style={{ fontSize: '3rem' }}
                            ></i>
                            <p className="mt-2 mb-0">
                                Выберите заказ, чтобы загрузить позиции для приёмки
                            </p>
                        </div>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={onHide} disabled={loading}>
                        Отмена
                    </Button>
                    <Button
                        variant="primary"
                        onClick={handleSubmit}
                        disabled={loading || !selectedOrderId}
                    >
                        {loading ? 'Проведение...' : 'Провести приёмку'}
                    </Button>
                </Modal.Footer>
            </Modal>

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

export default PurchaseReceiptModal;