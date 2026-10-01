import React, { useState, useEffect, useCallback } from 'react';
import { Button, Form, Badge } from 'react-bootstrap';
import {
    getRequisitions,
    createRequisition,
    approveRequisition,
    rejectRequisition,
    cancelRequisition,
    createOrder,
    getLocations,
    getCatalogItems,
    getSupplierItems,
    getSuppliers,
    getRequisitions as fetchRequisitions,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import RequisitionModal from './RequisitionModal';
import OrderModal from './OrderModal';
import { getRequisitionStatusBadge, SOURCE_LABELS } from './constants';
import './Purchasing.css';

const Requisitions = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [requisitions, setRequisitions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [statusFilter, setStatusFilter] = useState('');

    const [locations, setLocations] = useState([]);
    const [items, setItems] = useState([]);
    const [supplierItems, setSupplierItems] = useState([]);
    const [suppliers, setSuppliers] = useState([]);

    // Модалка заявки
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [viewOnly, setViewOnly] = useState(false);
    const [form, setForm] = useState({
        locationId: '',
        comment: '',
        lines: [],
        number: '',
        status: '',
        source: '',
        createdAt: '',
    });

    // Модалка заказа (создание из заявки)
    const [showOrderModal, setShowOrderModal] = useState(false);
    const [orderSaving, setOrderSaving] = useState(false);
    const [orderForm, setOrderForm] = useState({
        supplierId: '',
        locationId: '',
        requisitionId: '',
        orderDate: new Date().toISOString().slice(0, 10),
        expectedDeliveryDate: '',
        comment: '',
        lines: [],
        number: '',
        status: '',
        currency: '',
        overdue: false,
        createdAt: '',
    });

    // Загрузка справочников
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [locRes, itemsRes, siRes, supRes] = await Promise.all([
                    getLocations(),
                    getCatalogItems(),
                    getSupplierItems(),
                    getSuppliers(),
                ]);
                setLocations(Array.isArray(locRes) ? locRes : locRes?.data || []);
                setItems(Array.isArray(itemsRes) ? itemsRes : itemsRes?.data || []);
                setSupplierItems(Array.isArray(siRes) ? siRes : siRes?.data || []);
                setSuppliers(Array.isArray(supRes) ? supRes : supRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    // Загрузка заявок
    const load = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (statusFilter) params.status = statusFilter;
            const res = await fetchRequisitions(params);
            const list = Array.isArray(res) ? res : res?.data || [];
            setRequisitions(list);
        } catch (e) {
            console.error('LOAD REQUISITIONS ERROR:', e);
            addNotification('Ошибка загрузки заявок', 'danger');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, addNotification]);

    useEffect(() => {
        load();
    }, [load]);

    // ========== СОЗДАНИЕ ЗАЯВКИ ==========
    const handleAdd = () => {
        setEditing(null);
        setViewOnly(false);
        setForm({
            locationId: '',
            comment: '',
            lines: [],
            number: '',
            status: '',
            source: '',
            createdAt: '',
        });
        setShowModal(true);
    };

    const handleView = (req) => {
        setEditing(req);
        setViewOnly(true);
        setForm({
            locationId: req.locationId || req.location?.id || '',
            comment: req.comment || '',
            lines: (req.lines || []).map((l) => ({
                itemId: l.itemId || l.item?.id || '',
                supplierItemId: l.supplierItemId || '',
                quantity: l.requestedQuantity ?? l.quantity ?? '',
            })),
            number: req.number || '',
            status: req.status || '',
            source: req.source || '',
            createdAt: req.createdAt || '',
        });
        setShowModal(true);
    };

    const handleSave = async (payload) => {
        setSaving(true);
        try {
            await createRequisition(payload);
            addNotification('Заявка создана', 'success');
            setShowModal(false);
            setEditing(null);
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            const msg = e?.response?.data?.error || 'Ошибка создания заявки';
            addNotification(msg, 'danger');
        } finally {
            setSaving(false);
        }
    };

    // ========== ДЕЙСТВИЯ ПО ЗАЯВКЕ ==========
    const handleApprove = async (id) => {
        if (!window.confirm('Согласовать заявку?')) return;
        try {
            await approveRequisition(id);
            addNotification('Заявка согласована', 'success');
            await load();
        } catch (e) {
            console.error('APPROVE ERROR:', e);
            addNotification('Ошибка согласования', 'danger');
        }
    };

    const handleReject = async (id) => {
        if (!window.confirm('Отклонить заявку?')) return;
        try {
            await rejectRequisition(id);
            addNotification('Заявка отклонена', 'success');
            await load();
        } catch (e) {
            console.error('REJECT ERROR:', e);
            addNotification('Ошибка отклонения', 'danger');
        }
    };

    const handleCancel = async (id) => {
        if (!window.confirm('Отменить заявку?')) return;
        try {
            await cancelRequisition(id);
            addNotification('Заявка отменена', 'success');
            await load();
        } catch (e) {
            console.error('CANCEL ERROR:', e);
            addNotification('Ошибка отмены', 'danger');
        }
    };

    // ========== СОЗДАНИЕ ЗАКАЗА ИЗ ЗАЯВКИ ==========
    const handleCreateOrderFromRequisition = (req) => {
        // Берём все строки с supplierItemId
        const linesWithSupplier = (req.lines || []).filter((l) => l.supplierItemId);
        if (linesWithSupplier.length === 0) {
            addNotification(
                'В заявке нет позиций с указанным поставщиком. Заполните условие поставки в заявке.',
                'warning'
            );
            return;
        }

        // Определяем поставщика по первой строке
        const firstSI = supplierItems.find(
            (si) => si.id === Number(linesWithSupplier[0].supplierItemId)
        );
        const supplierId = firstSI?.supplierId || firstSI?.supplier?.id || '';
        if (!supplierId) {
            addNotification('Не удалось определить поставщика из заявки', 'danger');
            return;
        }

        // Отбираем только строки этого поставщика
        const sameSupplierLines = linesWithSupplier.filter((l) => {
            const si = supplierItems.find(
                (s) => s.id === Number(l.supplierItemId)
            );
            const siSupplierId = si?.supplierId || si?.supplier?.id;
            return Number(siSupplierId) === Number(supplierId);
        });

        const skippedCount = linesWithSupplier.length - sameSupplierLines.length;

        const orderLines = sameSupplierLines.map((l) => ({
            supplierItemId: Number(l.supplierItemId),
            quantity: Number(l.requestedQuantity ?? l.quantity ?? 1),
            unitPrice: '',
        }));

        setOrderForm({
            supplierId,
            locationId: req.locationId || req.location?.id || '',
            requisitionId: req.id,
            orderDate: new Date().toISOString().slice(0, 10),
            expectedDeliveryDate: '',
            comment: '',
            lines: orderLines,
            number: '',
            status: '',
            currency: '',
            overdue: false,
            createdAt: '',
        });
        setShowOrderModal(true);

        if (skippedCount > 0) {
            addNotification(
                `В заявке ${skippedCount} поз. у других поставщиков — они не войдут в заказ. Создайте отдельный заказ для них.`,
                'info'
            );
        }
    };

    const handleOrderSave = async (payload) => {
        setOrderSaving(true);
        try {
            await createOrder(payload);
            addNotification('Заказ создан из заявки', 'success');
            setShowOrderModal(false);
            // Обновляем список заявок — статус изменится на ORDERED
            await load();
        } catch (e) {
            console.error('CREATE ORDER ERROR:', e);
            const msg = e?.response?.data?.error || 'Ошибка создания заказа';
            addNotification(msg, 'danger');
        } finally {
            setOrderSaving(false);
        }
    };

    // ========== ОТОБРАЖЕНИЕ ==========
    const getLocationName = (req) =>
        req.location || locations.find((l) => l.id === req.locationId)?.name || '—';

    const getLinesCount = (req) => (req.lines || []).length;

    const getTotalQuantity = (req) => {
        if (!req.lines) return 0;
        return req.lines.reduce(
            (sum, l) => sum + Number(l.requestedQuantity ?? l.quantity ?? 0),
            0
        );
    };

    const canCreateOrder = (req) =>
        ['APPROVED', 'PARTIALLY_ORDERED'].includes(req.status);

    const columns = [
        {
            key: 'number',
            label: '№',
            getDisplayValue: (req) => (
                <span
                    className="fw-bold"
                    style={{ fontFamily: 'Courier New, monospace' }}
                >
          {req.number}
        </span>
            ),
        },
        {
            key: 'locationId',
            label: 'Склад',
            getDisplayValue: (req) => getLocationName(req),
        },
        {
            key: 'source',
            label: 'Источник',
            getDisplayValue: (req) =>
                req.source === 'AUTOMATIC' ? (
                    <Badge bg="info">{SOURCE_LABELS.AUTOMATIC}</Badge>
                ) : (
                    <Badge bg="secondary">{SOURCE_LABELS.MANUAL}</Badge>
                ),
        },
        {
            key: 'status',
            label: 'Статус',
            getDisplayValue: (req) => {
                const s = getRequisitionStatusBadge(req.status);
                return <Badge bg={s.bg}>{s.label}</Badge>;
            },
        },
        {
            key: 'lines',
            label: 'Позиций',
            getDisplayValue: (req) => getLinesCount(req),
        },
        {
            key: 'total',
            label: 'Всего ед.',
            getDisplayValue: (req) => getTotalQuantity(req),
        },
        {
            key: 'createdAt',
            label: 'Создана',
            format: (val) =>
                val
                    ? new Date(val).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                    })
                    : '—',
        },
        {
            key: 'actions',
            label: 'Действия',
            getDisplayValue: (req) => {
                const actions = [];

                // Кнопка "Создать заказ" для согласованных заявок
                if (canCreateOrder(req)) {
                    actions.push(
                        <Button
                            key="create-order"
                            size="sm"
                            variant="outline-primary"
                            className="me-1"
                            title="Создать заказ"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleCreateOrderFromRequisition(req);
                            }}
                        >
                            <i className="bi bi-cart-plus"></i>
                        </Button>
                    );
                }

                if (req.status === 'DRAFT' || req.status === 'PENDING_APPROVAL') {
                    actions.push(
                        <Button
                            key="approve"
                            size="sm"
                            variant="outline-success"
                            className="me-1"
                            title="Согласовать"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleApprove(req.id);
                            }}
                        >
                            <i className="bi bi-check-lg"></i>
                        </Button>,
                        <Button
                            key="reject"
                            size="sm"
                            variant="outline-danger"
                            title="Отклонить"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleReject(req.id);
                            }}
                        >
                            <i className="bi bi-x-lg"></i>
                        </Button>
                    );
                } else if (
                    req.status !== 'ORDERED' &&
                    req.status !== 'REJECTED' &&
                    req.status !== 'CANCELLED'
                ) {
                    actions.push(
                        <Button
                            key="cancel"
                            size="sm"
                            variant="outline-secondary"
                            className="ms-1"
                            title="Отменить"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleCancel(req.id);
                            }}
                        >
                            <i className="bi bi-slash-circle"></i>
                        </Button>
                    );
                }
                return actions.length ? <div className="d-flex">{actions}</div> : null;
            },
        },
    ];

    const addButton = <Button onClick={handleAdd}>+ Новая заявка</Button>;

    return (
        <div className="purchasing-page">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h2>Заявки на закупку</h2>
                <div className="d-flex gap-2">
                    <Form.Select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{ width: '220px' }}
                    >
                        <option value="">Все статусы</option>
                        <option value="DRAFT">Черновики</option>
                        <option value="PENDING_APPROVAL">Ожидают согласования</option>
                        <option value="APPROVED">Согласованы</option>
                        <option value="PARTIALLY_ORDERED">Частично заказаны</option>
                        <option value="ORDERED">Заказаны</option>
                        <option value="REJECTED">Отклонены</option>
                        <option value="CANCELLED">Отменены</option>
                    </Form.Select>
                    {addButton}
                </div>
            </div>

            <DataTable
                data={requisitions}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={handleView}
                onDelete={null}
                isMobile={isMobile}
                customFilters={{}}
                clickableColumnKey="number"
            />

            <RequisitionModal
                show={showModal}
                onHide={() => setShowModal(false)}
                onExited={() => {
                    setEditing(null);
                    setViewOnly(false);
                    setForm({
                        locationId: '',
                        comment: '',
                        lines: [],
                        number: '',
                        status: '',
                        source: '',
                        createdAt: '',
                    });
                }}
                editing={editing}
                form={form}
                setForm={setForm}
                locations={locations}
                items={items}
                supplierItems={supplierItems}
                onSave={handleSave}
                loading={saving}
                viewOnly={viewOnly}
            />

            <OrderModal
                show={showOrderModal}
                onHide={() => setShowOrderModal(false)}
                onExited={() => {
                    setOrderForm({
                        supplierId: '',
                        locationId: '',
                        requisitionId: '',
                        orderDate: new Date().toISOString().slice(0, 10),
                        expectedDeliveryDate: '',
                        comment: '',
                        lines: [],
                        number: '',
                        status: '',
                        currency: '',
                        overdue: false,
                        createdAt: '',
                    });
                }}
                editing={null}
                form={orderForm}
                setForm={setOrderForm}
                suppliers={suppliers}
                locations={locations}
                supplierItems={supplierItems}
                requisitions={requisitions}
                onSave={handleOrderSave}
                loading={orderSaving}
                viewOnly={false}
            />
        </div>
    );
};

export default Requisitions;