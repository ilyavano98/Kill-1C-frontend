import React, { useState, useEffect } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getCatalogLots,
    createCatalogLot,
    updateCatalogLot,
    deleteCatalogLot,
    getCatalogItems,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import LotModal from './LotModal';
import './Lots.css';

const Lots = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [items, setItems] = useState([]);
    const [saving, setSaving] = useState(false);
    const [filterItemId, setFilterItemId] = useState('');

    // Загрузка товаров
    useEffect(() => {
        const loadItems = async () => {
            try {
                const res = await getCatalogItems();
                setItems(Array.isArray(res) ? res : res?.data || []);
            } catch (e) {
                console.error('LOAD ITEMS ERROR:', e);
                addNotification('Ошибка загрузки товаров', 'danger');
            }
        };
        loadItems();
    }, [addNotification]);

    // useCrud
    const {
        items: lots,
        loading,
        show,
        setShow,
        editing,
        setEditing,
        form,
        setForm,
        del,
        openEdit,
        openAdd,
        load,
    } = useCrud({
        getItems: getCatalogLots,
        deleteItem: deleteCatalogLot,
        initialForm: {
            itemId: '',
            batchNumber: '',
            serialNumber: '',
            manufacturedAt: '',
            expiresAt: '',
            purchasePrice: '',
        },
        entityName: 'Партия',
        transformItemForEdit: (item) => ({
            itemId: item.item?.id || item.itemId || '',
            batchNumber: item.batchNumber || '',
            serialNumber: item.serialNumber || '',
            manufacturedAt: item.manufacturedAt || '',
            expiresAt: item.expiresAt || '',
            purchasePrice: item.purchasePrice ?? '',
        }),
    });

    // Сохранение
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const data = {
                itemId: Number(payload.itemId),
                batchNumber: payload.batchNumber || null,
                serialNumber: payload.serialNumber || null,
                manufacturedAt: payload.manufacturedAt || null,
                expiresAt: payload.expiresAt,
                purchasePrice:
                    payload.purchasePrice !== '' && payload.purchasePrice !== null
                        ? Number(payload.purchasePrice)
                        : null,
            };

            if (editing) {
                await updateCatalogLot(editing.id, data);
                addNotification('Партия обновлена', 'success');
            } else {
                await createCatalogLot(data);
                addNotification('Партия создана', 'success');
            }

            setShow(false);
            setEditing(null);
            setForm({
                itemId: '',
                batchNumber: '',
                serialNumber: '',
                manufacturedAt: '',
                expiresAt: '',
                purchasePrice: '',
            });
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            const msg = e?.response?.data?.error || 'Ошибка сохранения партии';
            addNotification(msg, 'danger');
        } finally {
            setSaving(false);
        }
    };

    // Фильтр по товару
    const customFilters = {};
    if (filterItemId) {
        customFilters.itemId = Number(filterItemId);
    }

    // Утилиты отображения
    const getItemName = (lot) => lot.item?.name || '—';
    const getItemSku = (lot) => lot.item?.sku || '';
    const getTrackingType = (lot) => {
        const item = items.find((i) => i.id === (lot.item?.id || lot.itemId));
        return item?.trackingType || '';
    };

    const formatDate = (d) => {
        if (!d) return '—';
        try {
            return new Date(d).toLocaleDateString('ru-RU');
        } catch {
            return d;
        }
    };

    // Считаем количество дней до истечения (для подсветки)
    const getDaysLeft = (lot) => {
        if (!lot.expiresAt) return null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const exp = new Date(lot.expiresAt);
        return Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
    };

    const columns = [
        { key: 'id', label: 'ID' },
        {
            key: 'item',
            label: 'Товар',
            getDisplayValue: (lot) => getItemName(lot),
        },
        {
            key: 'sku',
            label: 'Артикул',
            getDisplayValue: (lot) => getItemSku(lot) || '—',
        },
        {
            key: 'batchNumber',
            label: 'Партия',
            getDisplayValue: (lot) => lot.batchNumber || '—',
        },
        {
            key: 'serialNumber',
            label: 'Серийный №',
            getDisplayValue: (lot) => lot.serialNumber || '—',
        },
        {
            key: 'manufacturedAt',
            label: 'Произведена',
            format: formatDate,
        },
        {
            key: 'expiresAt',
            label: 'Срок годности',
            getDisplayValue: (lot) => {
                const daysLeft = getDaysLeft(lot);
                const formatted = formatDate(lot.expiresAt);
                if (daysLeft === null) return formatted;
                if (daysLeft < 0) {
                    return <span className="text-danger fw-bold">{formatted} (просрочено)</span>;
                }
                if (daysLeft <= 30) {
                    return <span className="text-warning fw-bold">{formatted} ({daysLeft} дн.)</span>;
                }
                return formatted;
            },
        },
        {
            key: 'purchasePrice',
            label: 'Закупка, ₽',
            format: (val) =>
                val !== null && val !== undefined ? Number(val).toFixed(2) : '—',
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новая партия</Button>;

    return (
        <div className="lots-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Партии</h2>
                <div className="d-flex gap-2">
                    <Form.Select
                        value={filterItemId}
                        onChange={(e) => setFilterItemId(e.target.value)}
                        style={{ width: '220px' }}
                    >
                        <option value="">Все товары</option>
                        {items
                            .filter((i) => i.trackingType !== 'QUANTITY')
                            .map((i) => (
                                <option key={i.id} value={i.id}>
                                    {i.name}
                                </option>
                            ))}
                    </Form.Select>
                    {addButton}
                </div>
            </div>

            <DataTable
                data={lots}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={customFilters}
                clickableColumnKey="batchNumber"
            />

            <LotModal
                show={show}
                onHide={() => {
                    setShow(false);
                    setEditing(null);
                }}
                editing={editing}
                form={form}
                setForm={setForm}
                items={items}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default Lots;