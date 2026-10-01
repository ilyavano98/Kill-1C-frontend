import React, { useState, useEffect } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getSupplierItems,
    createSupplierItem,
    updateSupplierItem,
    deleteSupplierItem,
    getSuppliers,
    getCatalogItems,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import './Purchasing.css';

const SupplierItems = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [saving, setSaving] = useState(false);
    const [filterName, setFilterName] = useState('');

    const [suppliers, setSuppliers] = useState([]);
    const [items, setItems] = useState([]);

    // Загрузка справочников
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [supRes, itemsRes] = await Promise.all([
                    getSuppliers(),
                    getCatalogItems(),
                ]);
                setSuppliers(Array.isArray(supRes) ? supRes : supRes?.data || []);
                setItems(Array.isArray(itemsRes) ? itemsRes : itemsRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    const {
        items: supplierItems,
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
        getItems: getSupplierItems,
        createItem: createSupplierItem,
        updateItem: updateSupplierItem,
        deleteItem: deleteSupplierItem,
        initialForm: {
            supplierId: '',
            itemId: '',
            supplierSku: '',
            minimumOrderQuantity: 0,
            orderMultiple: 1,
            leadTimeDays: 0,
            priority: 100,
            primarySupplier: false,
            active: true,
        },
        entityName: 'Условие поставки',
        transformPayload: (data) => ({
            supplierId: Number(data.supplierId),
            itemId: Number(data.itemId),
            supplierSku: data.supplierSku || '',
            minimumOrderQuantity: Number(data.minimumOrderQuantity) || 0,
            orderMultiple: Number(data.orderMultiple) || 1,
            leadTimeDays: Number(data.leadTimeDays) || 0,
            priority: Number(data.priority) || 100,
            primarySupplier: !!data.primarySupplier,
            active: data.active !== undefined ? data.active : true,
        }),
        transformItemForEdit: (item) => ({
            ...item,
            supplierId: item.supplierId || item.supplier?.id || '',
            itemId: item.itemId || item.item?.id || '',
        }),
    });

    // Сохранение
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const data = {
                supplierId: Number(payload.supplierId),
                itemId: Number(payload.itemId),
                supplierSku: payload.supplierSku || '',
                minimumOrderQuantity: Number(payload.minimumOrderQuantity) || 0,
                orderMultiple: Number(payload.orderMultiple) || 1,
                leadTimeDays: Number(payload.leadTimeDays) || 0,
                priority: Number(payload.priority) || 100,
                primarySupplier: !!payload.primarySupplier,
                active: payload.active !== undefined ? payload.active : true,
            };
            if (editing) {
                await updateSupplierItem(editing.id, data);
                addNotification('Условие поставки обновлено', 'success');
            } else {
                await createSupplierItem(data);
                addNotification('Условие поставки создано', 'success');
            }
            setShow(false);
            setEditing(null);
            setForm({
                supplierId: '',
                itemId: '',
                supplierSku: '',
                minimumOrderQuantity: 0,
                orderMultiple: 1,
                leadTimeDays: 0,
                priority: 100,
                primarySupplier: false,
                active: true,
            });
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            const msg = e?.response?.data?.error || 'Ошибка сохранения';
            addNotification(msg, 'danger');
        } finally {
            setSaving(false);
        }
    };

    // Фильтр по артикулу
    const customFilters = {};
    if (filterName) {
        customFilters.supplierSku = filterName;
    }

    const columns = [
        { key: 'id', label: 'ID' },
        {
            key: 'supplierName',
            label: 'Поставщик',
            getDisplayValue: (item) =>
                item.supplier || suppliers.find((s) => s.id === item.supplierId)?.name || '—',
        },
        {
            key: 'itemName',
            label: 'Товар',
            getDisplayValue: (item) =>
                item.item || items.find((i) => i.id === item.itemId)?.name || '—',
        },
        { key: 'supplierSku', label: 'Артикул поставщика' },
        {
            key: 'minimumOrderQuantity',
            label: 'Мин. партия',
            format: (val) => (val != null ? val : '—'),
        },
        {
            key: 'orderMultiple',
            label: 'Кратность',
            format: (val) => (val != null ? val : '—'),
        },
        {
            key: 'leadTimeDays',
            label: 'Срок, дней',
        },
        {
            key: 'priority',
            label: 'Приоритет',
        },
        {
            key: 'primarySupplier',
            label: 'Основной',
            format: (val) => (val ? 'Да' : 'Нет'),
        },
        {
            key: 'active',
            label: 'Активно',
            format: (val) => (val !== false ? 'Да' : 'Нет'),
        },
    ];

    const fields = [
        {
            key: 'supplierId',
            fieldType: 'select',
            label: 'Поставщик*',
            required: true,
            placeholder: 'Выберите поставщика',
            options: suppliers
                .filter((s) => s.active !== false)
                .map((s) => ({ value: s.id, label: `${s.name}${s.code ? ` (${s.code})` : ''}` })),
        },
        {
            key: 'itemId',
            fieldType: 'select',
            label: 'Товар*',
            required: true,
            placeholder: 'Выберите товар',
            options: items
                .filter((i) => i.active !== false)
                .map((i) => ({ value: i.id, label: `${i.name}${i.sku ? ` (${i.sku})` : ''}` })),
        },
        {
            key: 'supplierSku',
            fieldType: 'text',
            label: 'Артикул поставщика',
            required: false,
            placeholder: 'Например: VENDOR-TOWEL-10',
        },
        {
            key: 'minimumOrderQuantity',
            fieldType: 'number',
            label: 'Мин. партия',
            required: false,
            min: 0,
            step: 0.01,
        },
        {
            key: 'orderMultiple',
            fieldType: 'number',
            label: 'Кратность заказа',
            required: false,
            min: 0,
            step: 0.01,
        },
        {
            key: 'leadTimeDays',
            fieldType: 'number',
            label: 'Срок поставки, дней',
            required: false,
            min: 0,
            step: 1,
        },
        {
            key: 'priority',
            fieldType: 'number',
            label: 'Приоритет',
            required: false,
            min: 0,
            step: 1,
            placeholder: '10 приоритетнее, чем 100',
        },
        {
            key: 'primarySupplier',
            fieldType: 'checkbox',
            label: 'Основной поставщик',
        },
        {
            key: 'active',
            fieldType: 'checkbox',
            label: 'Активно',
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новое условие поставки</Button>;

    return (
        <div className="purchasing-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Условия поставки</h2>
                <div className="d-flex gap-2">
                    <Form.Control
                        type="text"
                        placeholder="Поиск по артикулу..."
                        value={filterName}
                        onChange={(e) => setFilterName(e.target.value)}
                        style={{ width: '220px' }}
                    />
                    {addButton}
                </div>
            </div>

            <DataTable
                data={supplierItems}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={customFilters}
                clickableColumnKey="itemName"
            />

            <EntityModal
                show={show}
                onHide={() => setShow(false)}
                title={editing ? 'Редактирование условия поставки' : 'Новое условие поставки'}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default SupplierItems;