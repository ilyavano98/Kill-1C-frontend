import React, { useState, useEffect, useCallback } from 'react';
import { Button, Form, Badge } from 'react-bootstrap';
import {
    getOrders,
    getOverdueOrders,
    createOrder,
    approveOrder,
    sendOrder,
    confirmOrder,
    cancelOrder,
    getSuppliers,
    getLocations,
    getSupplierItems,
    getRequisitions,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import OrderModal from './OrderModal';
import { getOrderStatusBadge } from './constants';
import './Purchasing.css';

const Orders = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [statusFilter, setStatusFilter] = useState('');
    const [overdueOnly, setOverdueOnly] = useState(false);

    const [suppliers, setSuppliers] = useState([]);
    const [locations, setLocations] = useState([]);
    const [supplierItems, setSupplierItems] = useState([]);
    const [requisitions, setRequisitions] = useState([]);

    // Модалка
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [viewOnly, setViewOnly] = useState(false);
    const [form, setForm] = useState({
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

    // Справочники
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [supRes, locRes, siRes, reqRes] = await Promise.all([
                    getSuppliers(),
                    getLocations(),
                    getSupplierItems(),
                    getRequisitions(),
                ]);
                setSuppliers(Array.isArray(supRes) ? supRes : supRes?.data || []);
                setLocations(Array.isArray(locRes) ? locRes : locRes?.data || []);
                setSupplierItems(Array.isArray(siRes) ? siRes : siRes?.data || []);
                setRequisitions(Array.isArray(reqRes) ? reqRes : reqRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    // Загрузка заказов
    const load = useCallback(async () => {
        setLoading(true);
        try {
            let res;
            if (overdueOnly) {
                res = await getOverdueOrders();
            } else {
                const params = {};
                if (statusFilter) params.status = statusFilter;
                res = await getOrders(params);
            }
            const list = Array.isArray(res) ? res : res?.data || [];
            setOrders(list);
        } catch (e) {
            console.error('LOAD ORDERS ERROR:', e);
            addNotification('Ошибка загрузки заказов', 'danger');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, overdueOnly, addNotification]);

    useEffect(() => {
        load();
    }, [load]);

    // Создание
    const handleAdd = () => {
        setEditing(null);
        setViewOnly(false);
        setForm({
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
        setShowModal(true);
    };

    // Просмотр
    const handleView = (order) => {
        setEditing(order);
        setViewOnly(true);
        setForm({
            supplierId: order.supplierId || order.supplier?.id || '',
            locationId: order.locationId || order.location?.id || '',
            requisitionId: order.requisitionId || '',
            orderDate: order.orderDate || '',
            expectedDeliveryDate: order.expectedDeliveryDate || '',
            comment: order.comment || '',
            lines: (order.lines || []).map((l) => ({
                supplierItemId: l.supplierItemId || '',
                quantity: l.orderedQuantity ?? l.quantity ?? '',
                unitPrice: l.unitPrice ?? '',
            })),
            number: order.number || '',
            status: order.status || '',
            currency: order.currency || '',
            overdue: order.overdue || false,
            createdAt: order.createdAt || '',
        });
        setShowModal(true);
    };

    // Сохранение
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            await createOrder(payload);
            addNotification('Заказ создан', 'success');
            setShowModal(false);
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            const msg = e?.response?.data?.error || 'Ошибка создания заказа';
            addNotification(msg, 'danger');
        } finally {
            setSaving(false);
        }
    };

    // Действия workflow
    const doAction = async (actionFn, id, successMsg) => {
        if (!window.confirm(`${successMsg}?`)) return;
        try {
            await actionFn(id);
            addNotification(successMsg, 'success');
            await load();
        } catch (e) {
            console.error('ACTION ERROR:', e);
            addNotification('Ошибка операции', 'danger');
        }
    };

    // Отображение
    const getSupplierName = (o) =>
        o.supplier || suppliers.find((s) => s.id === o.supplierId)?.name || '—';
    const getLocationName = (o) =>
        o.location || locations.find((l) => l.id === o.locationId)?.name || '—';

    const columns = [
        {
            key: 'number',
            label: '№',
            getDisplayValue: (o) => (
                <span className="fw-bold" style={{ fontFamily: 'Courier New, monospace' }}>
          {o.number}
        </span>
            ),
        },
        {
            key: 'supplier',
            label: 'Поставщик',
            getDisplayValue: (o) => getSupplierName(o),
        },
        {
            key: 'location',
            label: 'Склад',
            getDisplayValue: (o) => getLocationName(o),
        },
        {
            key: 'status',
            label: 'Статус',
            getDisplayValue: (o) => {
                const s = getOrderStatusBadge(o.status);
                return (
                    <>
                        <Badge bg={s.bg}>{s.label}</Badge>
                        {o.overdue && <Badge bg="danger" className="ms-1">Просрочен</Badge>}
                    </>
                );
            },
        },
        {
            key: 'orderDate',
            label: 'Дата заказа',
            format: (val) => (val ? new Date(val).toLocaleDateString('ru-RU') : '—'),
        },
        {
            key: 'expectedDeliveryDate',
            label: 'Ожидается',
            format: (val) => (val ? new Date(val).toLocaleDateString('ru-RU') : '—'),
        },
        {
            key: 'lines',
            label: 'Позиций',
            getDisplayValue: (o) => (o.lines || []).length,
        },
        {
            key: 'actions',
            label: 'Действия',
            getDisplayValue: (o) => {
                const actions = [];
                if (o.status === 'DRAFT') {
                    actions.push(
                        <Button
                            key="approve"
                            size="sm"
                            variant="outline-success"
                            className="me-1"
                            title="Согласовать"
                            onClick={(e) => {
                                e.stopPropagation();
                                doAction(approveOrder, o.id, 'Заказ согласован');
                            }}
                        >
                            <i className="bi bi-check-lg"></i>
                        </Button>
                    );
                }
                if (o.status === 'APPROVED') {
                    actions.push(
                        <Button
                            key="send"
                            size="sm"
                            variant="outline-info"
                            className="me-1"
                            title="Отправить поставщику"
                            onClick={(e) => {
                                e.stopPropagation();
                                doAction(sendOrder, o.id, 'Заказ отправлен');
                            }}
                        >
                            <i className="bi bi-send"></i>
                        </Button>
                    );
                }
                if (o.status === 'SENT') {
                    actions.push(
                        <Button
                            key="confirm"
                            size="sm"
                            variant="outline-primary"
                            className="me-1"
                            title="Подтвердить"
                            onClick={(e) => {
                                e.stopPropagation();
                                doAction(confirmOrder, o.id, 'Заказ подтверждён');
                            }}
                        >
                            <i className="bi bi-hand-thumbs-up"></i>
                        </Button>
                    );
                }
                if (!['RECEIVED', 'CANCELLED', 'CLOSED'].includes(o.status)) {
                    actions.push(
                        <Button
                            key="cancel"
                            size="sm"
                            variant="outline-secondary"
                            title="Отменить"
                            onClick={(e) => {
                                e.stopPropagation();
                                doAction(cancelOrder, o.id, 'Заказ отменён');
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

    const addButton = <Button onClick={handleAdd}>+ Новый заказ</Button>;

    return (
        <div className="purchasing-page">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h2>Заказы поставщикам</h2>
                <div className="d-flex gap-2 align-items-center">
                    <Form.Check
                        type="checkbox"
                        label="Только просроченные"
                        checked={overdueOnly}
                        onChange={(e) => setOverdueOnly(e.target.checked)}
                    />
                    <Form.Select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{ width: '200px' }}
                        disabled={overdueOnly}
                    >
                        <option value="">Все статусы</option>
                        <option value="DRAFT">Черновики</option>
                        <option value="APPROVED">Согласованы</option>
                        <option value="SENT">Отправлены</option>
                        <option value="CONFIRMED">Подтверждены</option>
                        <option value="PARTIALLY_RECEIVED">Частично получены</option>
                        <option value="RECEIVED">Получены</option>
                        <option value="CANCELLED">Отменены</option>
                        <option value="CLOSED">Закрыты</option>
                    </Form.Select>
                    {addButton}
                </div>
            </div>

            <DataTable
                data={orders}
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

            <OrderModal
                show={showModal}
                onHide={() => setShowModal(false)}
                onExited={() => {
                    setEditing(null);
                    setViewOnly(false);
                }}
                editing={editing}
                form={form}
                setForm={setForm}
                suppliers={suppliers}
                locations={locations}
                supplierItems={supplierItems}
                requisitions={requisitions}
                onSave={handleSave}
                loading={saving}
                viewOnly={viewOnly}
            />
        </div>
    );
};

export default Orders;