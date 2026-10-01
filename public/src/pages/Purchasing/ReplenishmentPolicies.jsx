import React, { useState, useEffect } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getReplenishmentPolicies,
    saveReplenishmentPolicy,
    deleteReplenishmentPolicy,
    getLocations,
    getCatalogItems,
    getSupplierItems,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import './Purchasing.css';

const AUTOMATION_MODES = [
    { value: 'SUGGEST_ONLY', label: 'Только предложение (не создаёт документ)' },
    { value: 'CREATE_DRAFT', label: 'Создавать черновик заявки' },
    { value: 'AUTO_APPROVE', label: 'Создавать сразу согласованную заявку' },
];

const ReplenishmentPolicies = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [saving, setSaving] = useState(false);

    const [locations, setLocations] = useState([]);
    const [items, setItems] = useState([]);
    const [supplierItems, setSupplierItems] = useState([]);

    // Загрузка справочников
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [locRes, itemsRes, siRes] = await Promise.all([
                    getLocations(),
                    getCatalogItems(),
                    getSupplierItems(),
                ]);
                setLocations(Array.isArray(locRes) ? locRes : locRes?.data || []);
                setItems(Array.isArray(itemsRes) ? itemsRes : itemsRes?.data || []);
                setSupplierItems(Array.isArray(siRes) ? siRes : siRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    const {
        items: policies,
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
        getItems: getReplenishmentPolicies,
        deleteItem: deleteReplenishmentPolicy,
        initialForm: {
            locationId: '',
            itemId: '',
            minimumStock: 0,
            maximumStock: 0,
            reorderPoint: 0,
            preferredSupplierItemId: '',
            automationMode: 'SUGGEST_ONLY',
            active: true,
        },
        entityName: 'Политика пополнения',
        transformItemForEdit: (item) => ({
            ...item,
            locationId: item.locationId || item.location?.id || '',
            itemId: item.itemId || item.item?.id || '',
            preferredSupplierItemId: item.preferredSupplierItemId || '',
            automationMode: item.automationMode || 'SUGGEST_ONLY',
            active: item.active !== false,
        }),
    });

    // Сохранение (PUT — create или update по паре)
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            // Валидация связей
            const minStock = Number(payload.minimumStock) || 0;
            const maxStock = Number(payload.maximumStock) || 0;
            const reorderPoint = Number(payload.reorderPoint) || 0;

            if (minStock > maxStock) {
                addNotification('Минимальный остаток не может быть больше максимального', 'danger');
                setSaving(false);
                return;
            }
            if (reorderPoint > maxStock) {
                addNotification('Точка перезаказа не может быть больше максимального остатка', 'danger');
                setSaving(false);
                return;
            }

            const data = {
                locationId: Number(payload.locationId),
                itemId: Number(payload.itemId),
                minimumStock: minStock,
                maximumStock: maxStock,
                reorderPoint: reorderPoint,
                preferredSupplierItemId: payload.preferredSupplierItemId
                    ? Number(payload.preferredSupplierItemId)
                    : null,
                automationMode: payload.automationMode || 'SUGGEST_ONLY',
                active: payload.active !== undefined ? payload.active : true,
            };

            await saveReplenishmentPolicy(data);
            addNotification(editing ? 'Политика обновлена' : 'Политика создана', 'success');

            setShow(false);
            setEditing(null);
            setForm({
                locationId: '',
                itemId: '',
                minimumStock: 0,
                maximumStock: 0,
                reorderPoint: 0,
                preferredSupplierItemId: '',
                automationMode: 'SUGGEST_ONLY',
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

    // Отображение
    const getLocationName = (policy) =>
        policy.location || locations.find((l) => l.id === policy.locationId)?.name || '—';
    const getItemName = (policy) =>
        policy.item || items.find((i) => i.id === policy.itemId)?.name || '—';
    const getSupplierItemLabel = (id) => {
        const si = supplierItems.find((s) => s.id === id);
        if (!si) return '—';
        return `${si.supplier || si.supplier?.name || 'Поставщик'} (${si.supplierSku || '—'})`;
    };

    const getAutomationLabel = (mode) =>
        AUTOMATION_MODES.find((m) => m.value === mode)?.label || mode || '—';

    const columns = [
        { key: 'id', label: 'ID' },
        {
            key: 'locationId',
            label: 'Склад',
            getDisplayValue: (item) => getLocationName(item),
        },
        {
            key: 'itemId',
            label: 'Товар',
            getDisplayValue: (item) => getItemName(item),
        },
        { key: 'minimumStock', label: 'Мин. остаток' },
        { key: 'maximumStock', label: 'Макс. остаток' },
        { key: 'reorderPoint', label: 'Точка перезаказа' },
        {
            key: 'preferredSupplierItemId',
            label: 'Поставщик',
            getDisplayValue: (item) => getSupplierItemLabel(item.preferredSupplierItemId),
        },
        {
            key: 'automationMode',
            label: 'Режим',
            getDisplayValue: (item) => getAutomationLabel(item.automationMode),
        },
        {
            key: 'active',
            label: 'Активно',
            format: (val) => (val !== false ? 'Да' : 'Нет'),
        },
    ];

    // Поля формы
    const fields = [
        {
            key: 'locationId',
            fieldType: 'select',
            label: 'Склад*',
            required: true,
            placeholder: 'Выберите склад',
            options: locations
                .filter((l) => l.active !== false)
                .map((l) => ({ value: l.id, label: l.name })),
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
            key: 'minimumStock',
            fieldType: 'number',
            label: 'Минимальный остаток',
            required: true,
            min: 0,
            step: 1,
        },
        {
            key: 'maximumStock',
            fieldType: 'number',
            label: 'Максимальный остаток',
            required: true,
            min: 0,
            step: 1,
        },
        {
            key: 'reorderPoint',
            fieldType: 'number',
            label: 'Точка перезаказа',
            required: true,
            min: 0,
            step: 1,
        },
        {
            key: 'preferredSupplierItemId',
            fieldType: 'select',
            label: 'Предпочтительный поставщик',
            required: false,
            placeholder: 'Не выбран',
            options: supplierItems
                .filter((si) => si.active !== false)
                .map((si) => ({
                    value: si.id,
                    label: `${si.supplier || si.supplier?.name || 'Поставщик'} — ${
                        si.item || si.item?.name || 'Товар'
                    }${si.supplierSku ? ` (${si.supplierSku})` : ''}`,
                })),
        },
        {
            key: 'automationMode',
            fieldType: 'select',
            label: 'Режим автоматизации',
            required: true,
            options: AUTOMATION_MODES,
        },
        {
            key: 'active',
            fieldType: 'checkbox',
            label: 'Активно',
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новая политика</Button>;

    return (
        <div className="purchasing-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Политики пополнения</h2>
                <div className="d-flex gap-2">{addButton}</div>
            </div>

            <DataTable
                data={policies}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={{}}
                clickableColumnKey="itemId"
            />

            <EntityModal
                show={show}
                onHide={() => setShow(false)}
                title={editing ? 'Редактирование политики' : 'Новая политика пополнения'}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default ReplenishmentPolicies;