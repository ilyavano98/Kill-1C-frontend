import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Row, Col, Table, Badge } from 'react-bootstrap';
import SelectSearch from '../../components/SelectSearch/SelectSearch';
import { getRequisitionStatusBadge, SOURCE_LABELS } from './constants';

const RequisitionModal = ({
                              show,
                              onHide,
                              onExited,
                              editing,
                              form,
                              setForm,
                              locations,
                              items,
                              supplierItems,
                              onSave,
                              loading,
                              viewOnly = false,
                          }) => {
    const [lines, setLines] = useState(form.lines || []);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        setLines(form.lines || []);
    }, [form.lines]);

    const addLine = () => {
        setLines([
            ...lines,
            { itemId: '', supplierItemId: '', quantity: 1 },
        ]);
    };

    const removeLine = (index) => {
        setLines(lines.filter((_, i) => i !== index));
    };

    const handleLineChange = (index, field, value) => {
        const newLines = [...lines];
        newLines[index] = { ...newLines[index], [field]: value };

        // Если меняем товар — сбрасываем поставщика, если он не подходит
        if (field === 'itemId') {
            const si = supplierItems.find((s) => s.id === newLines[index].supplierItemId);
            const siItemId = si?.itemId || si?.item?.id;
            if (siItemId && Number(siItemId) !== Number(value)) {
                newLines[index].supplierItemId = '';
            }
        }

        setLines(newLines);
        const key = `line_${index}_${field}`;
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: null }));
    };

    const handleFormChange = (field, value) => {
        setForm({ ...form, [field]: value });
        if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
    };

    const validate = () => {
        const newErrors = {};
        let hasError = false;

        if (!form.locationId) {
            newErrors.locationId = 'Выберите склад';
            hasError = true;
        }

        if (lines.length === 0) {
            newErrors.lines = 'Добавьте хотя бы одну позицию';
            hasError = true;
        } else {
            lines.forEach((line, idx) => {
                if (!line.itemId) {
                    newErrors[`line_${idx}_itemId`] = 'Выберите товар';
                    hasError = true;
                }
                if (!line.quantity || Number(line.quantity) <= 0) {
                    newErrors[`line_${idx}_quantity`] = 'Количество должно быть > 0';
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
                locationId: Number(form.locationId),
                comment: form.comment || '',
                lines: lines.map((l) => ({
                    itemId: Number(l.itemId),
                    supplierItemId: l.supplierItemId ? Number(l.supplierItemId) : null,
                    quantity: Number(l.quantity),
                })),
            });
        }
    };

    // Опции
    const locationOptions = locations
        .filter((l) => l.active !== false)
        .map((l) => ({ value: l.id, label: l.name }));

    const itemOptions = items
        .filter((i) => i.active !== false)
        .map((i) => ({ value: i.id, label: `${i.name}${i.sku ? ` (${i.sku})` : ''}` }));

    // Поставщики для строки — фильтруем по выбранному товару
    const getSupplierOptions = (itemId) => {
        return supplierItems
            .filter((si) => {
                if (si.active === false) return false;
                const siItemId = si.itemId || si.item?.id;
                return !itemId || Number(siItemId) === Number(itemId);
            })
            .map((si) => ({
                value: si.id,
                label: `${si.supplier || si.supplier?.name || 'Поставщик'}${
                    si.supplierSku ? ` (${si.supplierSku})` : ''
                }`,
            }));
    };

    return (
        <Modal show={show} onHide={onHide} onExited={onExited} size="xl">
            <Modal.Header closeButton>
                <Modal.Title>
                    {viewOnly
                        ? `Заявка ${form.number || ''}`
                        : editing
                            ? 'Редактирование заявки'
                            : 'Новая заявка на закупку'}
                </Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {/* Статус и источник при просмотре */}
                {viewOnly && (
                    <div className="d-flex gap-2 mb-3 flex-wrap align-items-center">
                        {form.status && (() => {
                            const s = getRequisitionStatusBadge(form.status);
                            return <Badge bg={s.bg}>{s.label}</Badge>;
                        })()}
                        {form.source && (
                            <Badge bg="secondary">{SOURCE_LABELS[form.source] || form.source}</Badge>
                        )}
                        {form.createdAt && (
                            <span className="text-muted small">
        Создана: {new Date(form.createdAt).toLocaleString('ru-RU')}
      </span>
                        )}
                    </div>
                )}

                <Row className="mb-3">
                    <Col md={6}>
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
                    <Col md={6}>
                        <Form.Group>
                            <Form.Label>Комментарий</Form.Label>
                            <Form.Control
                                type="text"
                                value={form.comment || ''}
                                onChange={(e) => handleFormChange('comment', e.target.value)}
                                disabled={loading || viewOnly}
                                placeholder="Внеплановая потребность"
                            />
                        </Form.Group>
                    </Col>
                </Row>

                <h6 className="mt-3">Позиции заявки</h6>
                <div className="table-responsive" style={{ overflow: 'visible' }}>
                    <Table striped bordered hover>
                        <thead>
                        <tr>
                            <th style={{ width: '35%' }}>Товар*</th>
                            <th style={{ width: '35%' }}>Поставщик</th>
                            <th style={{ width: '20%' }}>Количество*</th>
                            <th style={{ width: '10%' }}></th>
                        </tr>
                        </thead>
                        <tbody>
                        {lines.map((line, idx) => {
                            const errItem = errors[`line_${idx}_itemId`];
                            const errQty = errors[`line_${idx}_quantity`];

                            return (
                                <tr key={idx}>
                                    <td>
                                        <SelectSearch
                                            options={itemOptions}
                                            value={line.itemId}
                                            onChange={(val) => handleLineChange(idx, 'itemId', val)}
                                            placeholder="Выберите товар"
                                            isDisabled={loading || viewOnly}
                                            className="select-sm"
                                        />
                                        {errItem && <div className="text-danger small">{errItem}</div>}
                                    </td>
                                    <td>
                                        <SelectSearch
                                            options={getSupplierOptions(line.itemId)}
                                            value={line.supplierItemId}
                                            onChange={(val) => handleLineChange(idx, 'supplierItemId', val)}
                                            placeholder={
                                                line.itemId ? 'Выберите поставщика' : 'Сначала товар'
                                            }
                                            isDisabled={loading || viewOnly || !line.itemId}
                                            isClearable
                                            className="select-sm"
                                        />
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
                                    <td className="text-center">
                                        {!viewOnly && (
                                            <Button
                                                variant="outline-danger"
                                                size="sm"
                                                onClick={() => removeLine(idx)}
                                                disabled={loading}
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
                                <td colSpan="4" className="text-center text-muted">
                                    Нет позиций
                                </td>
                            </tr>
                        )}
                        </tbody>
                    </Table>
                    {errors.lines && <div className="text-danger">{errors.lines}</div>}
                </div>

                {!viewOnly && (
                    <Button variant="outline-primary" size="sm" onClick={addLine}>
                        + Добавить позицию
                    </Button>
                )}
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

export default RequisitionModal;