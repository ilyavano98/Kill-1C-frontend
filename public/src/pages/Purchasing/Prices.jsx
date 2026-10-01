import React, { useState, useEffect, useCallback } from 'react';
import { Button, Form, Card, Spinner, Badge } from 'react-bootstrap';
import {
    getSupplierItems,
    getSupplierItemPrices,
    createSupplierPrice,
    activateSupplierPrice,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import './Purchasing.css';

const CURRENCIES = [
    { value: 'RUB', label: 'RUB' },
    { value: 'USD', label: 'USD' },
    { value: 'EUR', label: 'EUR' },
];

const SOURCE_TYPES = [
    { value: 'MANUAL', label: 'Вручную' },
    { value: 'CONTRACT', label: 'Договор' },
    { value: 'CSV', label: 'CSV' },
    { value: 'XLSX', label: 'XLSX' },
    { value: 'SUPPLIER_API', label: 'API поставщика' },
    { value: 'ERP', label: 'ERP' },
    { value: 'RECEIPT', label: 'Из прихода' },
];

const Prices = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [supplierItems, setSupplierItems] = useState([]);
    const [selectedSupplierItemId, setSelectedSupplierItemId] = useState('');
    const [prices, setPrices] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showModal, setShowModal] = useState(false);

    const [form, setForm] = useState({
        price: '',
        currency: 'RUB',
        validFrom: new Date().toISOString().slice(0, 10),
        validTo: '',
        sourceType: 'MANUAL',
        externalSourceId: '',
        externalRecordId: '',
        comment: '',
        pending: false,
    });

    // Загрузка списка условий поставки (для селекта)
    useEffect(() => {
        const loadSupplierItems = async () => {
            try {
                const res = await getSupplierItems();
                const list = Array.isArray(res) ? res : res?.data || [];
                setSupplierItems(list);
            } catch (e) {
                console.error('LOAD SUPPLIER ITEMS ERROR:', e);
                addNotification('Ошибка загрузки условий поставки', 'danger');
            }
        };
        loadSupplierItems();
    }, [addNotification]);

    // Загрузка цен для выбранного supplierItem
    const loadPrices = useCallback(async () => {
        if (!selectedSupplierItemId) {
            setPrices([]);
            return;
        }
        setLoading(true);
        try {
            const res = await getSupplierItemPrices(selectedSupplierItemId);
            const list = Array.isArray(res) ? res : res?.data || [];
            setPrices(list);
        } catch (e) {
            console.error('LOAD PRICES ERROR:', e);
            addNotification('Ошибка загрузки истории цен', 'danger');
            setPrices([]);
        } finally {
            setLoading(false);
        }
    }, [selectedSupplierItemId, addNotification]);

    useEffect(() => {
        loadPrices();
    }, [loadPrices]);

    // Сохранение новой цены
    const handleSave = async (payload) => {
        if (!selectedSupplierItemId) {
            addNotification('Сначала выберите условие поставки', 'danger');
            return;
        }
        setSaving(true);
        try {
            const data = {
                price: Number(payload.price),
                currency: payload.currency || 'RUB',
                validFrom: payload.validFrom,
                validTo: payload.validTo || null,
                sourceType: payload.sourceType || 'MANUAL',
                externalSourceId: payload.externalSourceId || null,
                externalRecordId: payload.externalRecordId || null,
                comment: payload.comment || '',
                pending: !!payload.pending,
            };
            await createSupplierPrice(selectedSupplierItemId, data);
            addNotification('Цена добавлена', 'success');
            setShowModal(false);
            setForm({
                price: '',
                currency: 'RUB',
                validFrom: new Date().toISOString().slice(0, 10),
                validTo: '',
                sourceType: 'MANUAL',
                externalSourceId: '',
                externalRecordId: '',
                comment: '',
                pending: false,
            });
            await loadPrices();
        } catch (e) {
            console.error('SAVE PRICE ERROR:', e);
            const msg = e?.response?.data?.error || 'Ошибка сохранения цены';
            addNotification(msg, 'danger');
        } finally {
            setSaving(false);
        }
    };

    // Активация черновика
    const handleActivate = async (priceId) => {
        if (!window.confirm('Активировать эту цену?')) return;
        try {
            await activateSupplierPrice(priceId);
            addNotification('Цена активирована', 'success');
            await loadPrices();
        } catch (e) {
            console.error('ACTIVATE ERROR:', e);
            addNotification('Ошибка активации', 'danger');
        }
    };

    // Отображение
    const formatDate = (d) => {
        if (!d) return '—';
        try {
            return new Date(d).toLocaleDateString('ru-RU');
        } catch {
            return d;
        }
    };

    const getStatusBadge = (status) => {
        const map = {
            ACTIVE: { bg: 'success', text: 'Активна' },
            PENDING: { bg: 'warning', text: 'Ожидает активации' },
            EXPIRED: { bg: 'secondary', text: 'Истекла' },
            CLOSED: { bg: 'secondary', text: 'Закрыта' },
            CANCELLED: { bg: 'danger', text: 'Отменена' },
        };
        const s = map[status] || { bg: 'secondary', text: status || '—' };
        return <Badge bg={s.bg}>{s.text}</Badge>;
    };

    // Определяем текущую активную цену (для подсветки)
    const today = new Date().toISOString().slice(0, 10);
    const isCurrent = (price) => {
        if (price.status !== 'ACTIVE') return false;
        const from = price.validFrom;
        const to = price.validTo;
        if (from && from > today) return false;
        if (to && to < today) return false;
        return true;
    };

    const columns = [
        { key: 'id', label: 'ID' },
        {
            key: 'price',
            label: 'Цена',
            getDisplayValue: (item) => {
                const val = Number(item.price).toFixed(2);
                const cur = item.currency || 'RUB';
                const isCur = isCurrent(item);
                return isCur ? (
                    <span className="fw-bold text-success">
            {val} {cur} ⭐
          </span>
                ) : (
                    `${val} ${cur}`
                );
            },
        },
        {
            key: 'validFrom',
            label: 'Действует с',
            format: formatDate,
        },
        {
            key: 'validTo',
            label: 'Действует по',
            format: formatDate,
        },
        {
            key: 'sourceType',
            label: 'Источник',
            getDisplayValue: (item) =>
                SOURCE_TYPES.find((s) => s.value === item.sourceType)?.label ||
                item.sourceType ||
                '—',
        },
        {
            key: 'status',
            label: 'Статус',
            getDisplayValue: (item) => getStatusBadge(item.status),
        },
        { key: 'comment', label: 'Комментарий' },
        {
            key: 'actions',
            label: 'Действия',
            getDisplayValue: (item) =>
                item.status === 'PENDING' ? (
                    <Button
                        size="sm"
                        variant="outline-success"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleActivate(item.id);
                        }}
                    >
                        Активировать
                    </Button>
                ) : null,
        },
    ];

    // Формат отображения supplierItem в селекте
    const supplierItemOptions = supplierItems.map((si) => ({
        value: si.id,
        label: `${si.item || si.item?.name || 'Товар'} — ${
            si.supplier || si.supplier?.name || 'Поставщик'
        }${si.supplierSku ? ` (${si.supplierSku})` : ''}`,
    }));

    const fields = [
        {
            key: 'price',
            fieldType: 'number',
            label: 'Цена*',
            required: true,
            min: 0,
            step: 0.01,
            placeholder: '0.00',
        },
        {
            key: 'currency',
            fieldType: 'select',
            label: 'Валюта*',
            required: true,
            options: CURRENCIES,
        },
        {
            key: 'validFrom',
            fieldType: 'date',
            label: 'Действует с*',
            required: true,
        },
        {
            key: 'validTo',
            fieldType: 'date',
            label: 'Действует по',
            required: false,
        },
        {
            key: 'sourceType',
            fieldType: 'select',
            label: 'Источник',
            required: false,
            options: SOURCE_TYPES,
        },
        {
            key: 'externalSourceId',
            fieldType: 'text',
            label: 'Внешний источник',
            required: false,
            placeholder: 'Например: CONTRACT-2026-17',
        },
        {
            key: 'externalRecordId',
            fieldType: 'text',
            label: 'Внешняя запись',
            required: false,
            placeholder: 'Например: LINE-45',
        },
        {
            key: 'comment',
            fieldType: 'textarea',
            label: 'Комментарий',
            required: false,
        },
        {
            key: 'pending',
            fieldType: 'checkbox',
            label: 'Черновик (не участвует в заказах)',
        },
    ];

    return (
        <div className="purchasing-page">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h2>История цен</h2>
            </div>

            {/* Селект supplierItem + кнопка добавить */}
            <Card className="p-3 mb-3">
                <div className="d-flex gap-2 align-items-end flex-wrap">
                    <div style={{ flex: 1, minWidth: 280 }}>
                        <Form.Label>Условие поставки (товар + поставщик)</Form.Label>
                        <Form.Select
                            value={selectedSupplierItemId}
                            onChange={(e) => setSelectedSupplierItemId(e.target.value)}
                        >
                            <option value="">— Выберите товар и поставщика —</option>
                            {supplierItemOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </Form.Select>
                    </div>
                    <Button
                        variant="primary"
                        onClick={() => setShowModal(true)}
                        disabled={!selectedSupplierItemId}
                    >
                        + Добавить цену
                    </Button>
                    <Button
                        variant="outline-secondary"
                        onClick={loadPrices}
                        disabled={!selectedSupplierItemId || loading}
                    >
                        Обновить
                    </Button>
                </div>
            </Card>

            {!selectedSupplierItemId ? (
                <Card className="p-4 text-center text-muted">
                    Выберите условие поставки, чтобы увидеть историю цен
                </Card>
            ) : loading ? (
                <div className="text-center my-4">
                    <Spinner animation="border" variant="primary" />
                </div>
            ) : (
                <DataTable
                    data={prices}
                    columns={columns}
                    idField="id"
                    itemsPerPage={12}
                    addButton={null}
                    onEdit={null}
                    onDelete={null}
                    isMobile={isMobile}
                    customFilters={{}}
                    clickableColumnKey={null}
                />
            )}

            <EntityModal
                show={showModal}
                onHide={() => setShowModal(false)}
                title="Новая цена"
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving}
            />
        </div>
    );
};

export default Prices;