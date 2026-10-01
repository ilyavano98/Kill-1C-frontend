import React, { useState, useEffect, useMemo } from 'react';
import { Modal, Button, Form, Row, Col, Table, Badge } from 'react-bootstrap';
import SelectSearch from '../../components/SelectSearch/SelectSearch';
import { getOrderStatusBadge } from './constants';

const OrderModal = ({
                        show,
                        onHide,
                        onExited,
                        editing,
                        form,
                        setForm,
                        suppliers,
                        locations,
                        supplierItems,
                        requisitions,
                        onSave,
                        loading,
                        viewOnly = false,
                    }) => {
    const [lines, setLines] = useState(form.lines || []);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        setLines(form.lines || []);
    }, [form.lines]);

    // Поставщики, у которых есть условия для выбранного склада (все активные)
    const supplierOptions = useMemo(
        () =>
            suppliers
                .filter((s) => s.active !== false)
                .map((s) => ({ value: s.id, label: `${s.name}${s.code ? ` (${s.code})` : ''}` })),
        [suppliers]
    );

    const locationOptions = useMemo(
        () =>
            locations
                .filter((l) => l.active !== false)
                .map((l) => ({ value: l.id, label: l.name })),
        [locations]
    );

    const requisitionOptions = useMemo(
        () =>
            requisitions
                .filter((r) => ['APPROVED', 'PARTIALLY_ORDERED'].includes(r.status))
                .map((r) => ({
                    value: r.id,
                    label: `${r.number} — ${r.location || `Склад #${r.locationId}`}`,
                })),
        [requisitions]
    );

    // Условия поставки конкретного поставщика
    const getSupplierItemOptions = (supplierId) => {
        return supplierItems
            .filter((si) => {
                if (si.active === false) return false;
                const siSupplierId = si.supplierId || si.supplier?.id;
                return !supplierId || Number(siSupplierId) === Number(supplierId);
            })
            .map((si) => ({
                value: si.id,
                label: `${si.item || si.item?.name || 'Товар'}${
                    si.supplierSku ? ` (${si.supplierSku})` : ''
                }`,
            }));
    };

    const addLine = () => {
        setLines([...lines, { supplierItemId: '', quantity: 1, unitPrice: '' }]);
    };

    const removeLine = (index) => {
        setLines(lines.filter((_, i) => i !== index));
    };

    const handleLineChange = (index, field, value) => {
        const newLines = [...lines];
        newLines[index] = { ...newLines[index], [field]: value };
        setLines(newLines);
        const key = `line_${index}_${field}`;
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: null }));
    };

    const handleFormChange = (field, value) => {
        setForm({ ...form, [field]: value });
        if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));

        // Если сменили поставщика — сбрасываем строки (в них несовместимые условия)
        if (field === 'supplierId' && editing === null) {
            setLines([]);
        }
    };

    const validate = () => {
        const newErrors = {};
        let hasError = false;

        if (!form.supplierId) {
            newErrors.supplierId = 'Выберите поставщика';
            hasError = true;
        }
        if (!form.locationId) {
            newErrors.locationId = 'Выберите склад';
            hasError = true;
        }
        if (!form.orderDate) {
            newErrors.orderDate = 'Укажите дату заказа';
            hasError = true;
        }
        if (
            form.orderDate &&
            form.expectedDeliveryDate &&
            new Date(form.expectedDeliveryDate) < new Date(form.orderDate)
        ) {
            newErrors.expectedDeliveryDate = 'Дата поставки раньше даты заказа';
            hasError = true;
        }
        if (lines.length === 0) {
            newErrors.lines = 'Добавьте хотя бы одну позицию';
            hasError = true;
        } else {
            lines.forEach((line, idx) => {
                if (!line.supplierItemId) {
                    newErrors[`line_${idx}_supplierItemId`] = 'Выберите товар';
                    hasError = true;
                }
                if (!line.quantity || Number(line.quantity) <= 0) {
                    newErrors[`line_${idx}_quantity`] = 'Количество > 0';
                    hasError = true;
                }
            });
        }

        setErrors(newErrors);
        return !hasError;
    };

    const handleSave = () => {
        if (viewOnly) return;
        if (validate()) {
            onSave({
                supplierId: Number(form.supplierId),
                locationId: Number(form.locationId),
                requisitionId: form.requisitionId ? Number(form.requisitionId) : null,
                orderDate: form.orderDate,
                expectedDeliveryDate: form.expectedDeliveryDate || null,
                comment: form.comment || '',
                lines: lines.map((l) => ({
                    supplierItemId: Number(l.supplierItemId),
                    quantity: Number(l.quantity),
                    unitPrice:
                        l.unitPrice !== '' && l.unitPrice !== null && l.unitPrice !== undefined
                            ? Number(l.unitPrice)
                            : null,
                })),
            });
        }
    };

    // Сумма заказа
    const totalSum = lines.reduce(
        (sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0),
        0
    );

    // Общее количество позиций
    const totalQuantity = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);

    return (
        <Modal show={show} onHide={onHide} onExited={onExited} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>
                    {viewOnly
                        ? `Заказ ${form.number || ''}`
                        : editing
                            ? 'Редактирование заказа'
                            : 'Новый заказ поставщику'}
                </Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {/* Статус в режиме просмотра */}
                {viewOnly && (
                    <div className="d-flex gap-2 mb-3 flex-wrap align-items-center">
                        {form.status && (() => {
                            const s = getOrderStatusBadge(form.status);
                            return <Badge bg={s.bg}>{s.label}</Badge>;
                        })()}
                        {form.overdue && <Badge bg="danger">Просрочен</Badge>}
                        {form.currency && <Badge bg="light" text="dark">{form.currency}</Badge>}
                        {form.createdAt && (
                            <span className="text-muted small">
                Создан: {new Date(form.createdAt).toLocaleString('ru-RU')}
              </span>
                        )}
                    </div>
                )}

                <Row className="mb-3">
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Поставщик*</Form.Label>
                            <SelectSearch
                                options={supplierOptions}
                                value={form.supplierId}
                                onChange={(val) => handleFormChange('supplierId', val)}
                                placeholder="Выберите поставщика"
                                isDisabled={loading || viewOnly}
                            />
                            {errors.supplierId && (
                                <div className="text-danger small">{errors.supplierId}</div>
                            )}
                        </Form.Group>
                    </Col>
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Склад*</Form.Label>
                            <SelectSearch
                                options={locationOptions}
                                value={form.locationId}
                                onChange={(val) => handleFormChange('locationId', val)}
                                placeholder="Выберите склад"
                                isDisabled={loading || viewOnly}
                            />
                            {errors.locationId && (
                                <div className="text-danger small">{errors.locationId}</div>
                            )}
                        </Form.Group>
                    </Col>
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Связанная заявка</Form.Label>
                            <SelectSearch
                                options={requisitionOptions}
                                value={form.requisitionId}
                                onChange={(val) => handleFormChange('requisitionId', val)}
                                placeholder="Не выбрана"
                                isDisabled={loading || viewOnly}
                                isClearable
                            />
                        </Form.Group>
                    </Col>
                </Row>

                <Row className="mb-3">
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Дата заказа*</Form.Label>
                            <Form.Control
                                type="date"
                                value={form.orderDate || ''}
                                onChange={(e) => handleFormChange('orderDate', e.target.value)}
                                disabled={loading || viewOnly}
                                isInvalid={!!errors.orderDate}
                            />
                            <Form.Control.Feedback type="invalid">
                                {errors.orderDate}
                            </Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Ожидаемая дата поставки</Form.Label>
                            <Form.Control
                                type="date"
                                value={form.expectedDeliveryDate || ''}
                                onChange={(e) =>
                                    handleFormChange('expectedDeliveryDate', e.target.value)
                                }
                                disabled={loading || viewOnly}
                                isInvalid={!!errors.expectedDeliveryDate}
                            />
                            <Form.Control.Feedback type="invalid">
                                {errors.expectedDeliveryDate}
                            </Form.Control.Feedback>
                        </Form.Group>
                    </Col>
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label>Комментарий</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.comment || ''}
                                onChange={(e) => handleFormChange('comment', e.target.value)}
                                disabled={loading || viewOnly}
                                placeholder="Доставка до 12:00"
                            />
                        </Form.Group>
                    </Col>
                </Row>

                <h6 className="mt-3">Позиции заказа</h6>
                <div className="table-responsive" style={{ overflow: 'visible' }}>
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th style={{ width: '35%' }}>Товар (условие)*</th>
                            <th style={{ width: '15%' }}>Количество*</th>
                            <th style={{ width: '18%' }}>Цена заказа</th>
                            <th style={{ width: '15%' }}>Сумма</th>
                            <th style={{ width: '7%' }}></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => {
                            const errSI = errors[`line_${idx}_supplierItemId`];
                            const errQty = errors[`line_${idx}_quantity`];
                            const sum =
                                (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);

                            return (
                                <tr key={idx}>
                                    <td>
                                        <SelectSearch
                                            options={getSupplierItemOptions(form.supplierId)}
                                            value={line.supplierItemId}
                                            onChange={(val) =>
                                                handleLineChange(idx, 'supplierItemId', val)
                                            }
                                            placeholder={
                                                form.supplierId
                                                    ? 'Выберите товар'
                                                    : 'Сначала поставщик'
                                            }
                                            isDisabled={loading || viewOnly || !form.supplierId}
                                            className="select-sm"
                                        />
                                        {errSI && <div className="text-danger small">{errSI}</div>}
                                    </td>
                                    <td>
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={line.quantity || ''}
                                            onChange={(e) =>
                                                handleLineChange(idx, 'quantity', e.target.value)
                                            }
                                            isInvalid={!!errQty}
                                            disabled={viewOnly}
                                        />
                                        {errQty && <div className="text-danger small">{errQty}</div>}
                                    </td>
                                    <td>
                                        <Form.Control
                                            size="sm"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="из прайса"
                                            value={line.unitPrice ?? ''}
                                            onChange={(e) =>
                                                handleLineChange(idx, 'unitPrice', e.target.value)
                                            }
                                            disabled={viewOnly}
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
                                    <td className="text-center">
                                        {!viewOnly && (
                                            <Button
                                                variant="outline-danger"
                                                size="sm"
                                                onClick={() => removeLine(idx)}
                                            >
                                                ✕
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                        {lines.length === 0 && (
                            <tr>
                                <td colSpan="5" className="text-center text-muted">
                                    Нет позиций
                                </td>
                            </tr>
                        )}
                        </tbody>
                        {lines.length > 0 && (
                            <tfoot>
                            <tr>
                                <td colSpan="3" className="text-end fw-bold">
                                    Итого:
                                </td>
                                <td className="fw-bold">{totalSum.toFixed(2)} ₽</td>
                                <td></td>
                            </tr>
                            </tfoot>
                        )}
                    </Table>
                    {errors.lines && <div className="text-danger">{errors.lines}</div>}
                </div>

                {!viewOnly && (
                    <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={addLine}
                        disabled={!form.supplierId}
                    >
                        + Добавить позицию
                    </Button>
                )}

                <Row className="mt-3">
                    <Col md={6}>
            <span>
              Всего позиций: <strong>{lines.length}</strong> · Общее количество:{' '}
                <strong>{totalQuantity}</strong>
            </span>
                    </Col>
                </Row>

                <div className="text-muted small mt-2">
                    Цена: если оставить пустой — будет выбрана действующая цена поставщика
                    на дату заказа.
                </div>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onHide} disabled={loading}>
                    {viewOnly ? 'Закрыть' : 'Отмена'}
                </Button>
                {!viewOnly && (
                    <Button variant="primary" onClick={handleSave} disabled={loading}>
                        {loading ? 'Сохранение...' : 'Сохранить'}
                    </Button>
                )}
            </Modal.Footer>
        </Modal>
    );
};

export default OrderModal;