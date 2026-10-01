import React, { useState, useEffect, useCallback } from 'react';
import { Button, Form, Badge } from 'react-bootstrap';
import {
    getPurchaseReceipts,
    createPurchaseReceipt,
    getOrders,
    getCatalogLots,
    createCatalogLot,
    getCatalogItems,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import PurchaseReceiptModal from './PurchaseReceiptModal';
import './Purchasing.css';

const RECEIPT_STATUS_MAP = {
    POSTED: { bg: 'success', label: 'Проведена' },
    REQUIRES_APPROVAL: { bg: 'warning', label: 'Требует согласования' },
    CANCELLED: { bg: 'dark', label: 'Отменена' },
};

const PurchaseReceipts = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [receipts, setReceipts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [orders, setOrders] = useState([]);
    const [lots, setLots] = useState([]);
    const [items, setItems] = useState([]);

    const [showModal, setShowModal] = useState(false);

    // Загрузка справочников
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [ordersRes, lotsRes, itemsRes] = await Promise.all([
                    getOrders(),
                    getCatalogLots(),
                    getCatalogItems(),
                ]);
                setOrders(Array.isArray(ordersRes) ? ordersRes : ordersRes?.data || []);
                setLots(Array.isArray(lotsRes) ? lotsRes : lotsRes?.data || []);
                setItems(Array.isArray(itemsRes) ? itemsRes : itemsRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    // Загрузка приёмок
    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getPurchaseReceipts();
            setReceipts(Array.isArray(res) ? res : res?.data || []);
        } catch (e) {
            console.error('LOAD RECEIPTS ERROR:', e);
            addNotification('Ошибка загрузки приёмок', 'danger');
        } finally {
            setLoading(false);
        }
    }, [addNotification]);

    useEffect(() => {
        load();
    }, [load]);

    // Создание партии
    const handleCreateLot = async (data) => {
        const res = await createCatalogLot(data);
        return res?.data || res;
    };

    const handleLotCreated = (newLot) => {
        setLots((prev) => [...prev, newLot]);
    };

    // Проведение приёмки
    const handleSubmit = async (orderId, payload) => {
        setSaving(true);
        try {
            const res = await createPurchaseReceipt(orderId, payload);
            const receipt = res?.data || res;
            if (receipt?.status === 'REQUIRES_APPROVAL') {
                addNotification(
                    'Приёмка проведена. Есть расхождения — требуется согласование',
                    'warning'
                );
            } else {
                addNotification('Приёмка проведена', 'success');
            }
            setShowModal(false);
            await load();
        } catch (e) {
            console.error('SAVE RECEIPT ERROR:', e);
            const msg = e?.response?.data?.error || 'Ошибка приёмки';
            addNotification(msg, 'danger');
        } finally {
            setSaving(false);
        }
    };

    const getOrderNumber = (r) => {
        const order = orders.find((o) => o.id === r.orderId);
        return order?.number || `#${r.orderId}`;
    };

    const columns = [
        {
            key: 'number',
            label: '№',
            getDisplayValue: (r) => (
                <span
                    className="fw-bold"
                    style={{ fontFamily: 'Courier New, monospace' }}
                >
          {r.number}
        </span>
            ),
        },
        {
            key: 'orderId',
            label: 'Заказ',
            getDisplayValue: (r) => getOrderNumber(r),
        },
        {
            key: 'supplierDocumentNumber',
            label: 'Документ поставщика',
            getDisplayValue: (r) => r.supplierDocumentNumber || '—',
        },
        {
            key: 'operationDate',
            label: 'Дата операции',
            format: (val) =>
                val ? new Date(val).toLocaleDateString('ru-RU') : '—',
        },
        {
            key: 'status',
            label: 'Статус',
            getDisplayValue: (r) => {
                const s = RECEIPT_STATUS_MAP[r.status] || {
                    bg: 'secondary',
                    label: r.status,
                };
                return <Badge bg={s.bg}>{s.label}</Badge>;
            },
        },
        {
            key: 'lines',
            label: 'Позиций',
            getDisplayValue: (r) => (r.lines || []).length,
        },
    ];

    const addButton = (
        <Button onClick={() => setShowModal(true)}>+ Новая приёмка</Button>
    );

    return (
        <div className="purchasing-page">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h2>Приёмки заказов</h2>
                {addButton}
            </div>

            <DataTable
                data={receipts}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={null}
                onDelete={null}
                isMobile={isMobile}
                customFilters={{}}
            />

            <PurchaseReceiptModal
                show={showModal}
                onHide={() => setShowModal(false)}
                onExited={() => {}}
                orders={orders}
                lots={lots}
                items={items}
                onCreateLot={handleCreateLot}
                onLotCreated={handleLotCreated}
                onSubmit={handleSubmit}
                loading={saving}
            />
        </div>
    );
};

export default PurchaseReceipts;