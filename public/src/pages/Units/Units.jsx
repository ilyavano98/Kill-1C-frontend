import React, { useState, useEffect } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getUnits,
    createItemUnit,
    updateUnit,
    deleteUnit,
    getCatalogItems,
    getUnitTypes,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import './Units.css';

const Units = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [items, setItems] = useState([]);
    const [unitTypes, setUnitTypes] = useState([]);
    const [saving, setSaving] = useState(false);
    const [filterItemId, setFilterItemId] = useState('');

    // Загрузка справочников: товары + типы единиц
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [itemsRes, typesRes] = await Promise.all([
                    getCatalogItems(),
                    getUnitTypes(),
                ]);
                setItems(Array.isArray(itemsRes) ? itemsRes : itemsRes?.data || []);
                setUnitTypes(Array.isArray(typesRes) ? typesRes : typesRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    // useCrud
    const {
        items: units,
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
        getItems: getUnits,
        deleteItem: deleteUnit,
        initialForm: {
            itemId: '',
            typeId: '',
            name: '',
            multiplier: 1,
            baseUnit: false,
            availableForSale: true,
            availableForWriteOff: true,
        },
        entityName: 'Единица измерения',
        transformItemForEdit: (item) => ({
            ...item,
            itemId: item.item?.id || item.itemId || '',
            typeId: item.type?.id || item.typeId || '',
            name: item.name || '',
            multiplier: item.multiplier ?? 1,
            baseUnit: !!item.baseUnit,
            availableForSale: item.availableForSale !== false,
            availableForWriteOff: item.availableForWriteOff !== false,
        }),
    });

    // Обработчик сохранения
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const itemId = Number(payload.itemId);
            const data = {
                typeId: Number(payload.typeId),
                name: payload.name,
                multiplier: Number(payload.multiplier) || 1,
                baseUnit: !!payload.baseUnit,
                availableForSale: !!payload.availableForSale,
                availableForWriteOff: !!payload.availableForWriteOff,
            };

            if (editing) {
                // Обновление: PUT /inventory/catalog/units/{id}
                await updateUnit(editing.id, data);
                addNotification('Единица измерения обновлена', 'success');
            } else {
                // Создание: POST /inventory/catalog/items/{itemId}/units
                await createItemUnit(itemId, data);
                addNotification('Единица измерения создана', 'success');
            }

            setShow(false);
            setEditing(null);
            setForm({
                itemId: '',
                typeId: '',
                name: '',
                multiplier: 1,
                baseUnit: false,
                availableForSale: true,
                availableForWriteOff: true,
            });
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        } finally {
            setSaving(false);
        }
    };

    // Фильтр по товару
    const customFilters = {};
    if (filterItemId) {
        customFilters.itemId = Number(filterItemId);
    }

    // Функции отображения
    const getItemName = (id) => items.find((i) => i.id === id)?.name || '—';
    const getTypeName = (typeId) => unitTypes.find((t) => t.id === typeId)?.name || '—';

    const columns = [
        { key: 'id', label: 'ID' },
        {
            key: 'itemId',
            label: 'Товар',
            getDisplayValue: (item) => item.item?.name || getItemName(item.itemId),
        },
        {
            key: 'typeId',
            label: 'Тип',
            getDisplayValue: (item) => item.type?.name || getTypeName(item.typeId),
        },
        { key: 'name', label: 'Наименование' },
        { key: 'multiplier', label: 'Коэффициент' },
        {
            key: 'baseUnit',
            label: 'Базовая',
            format: (val) => (val ? 'Да' : 'Нет'),
        },
        {
            key: 'availableForSale',
            label: 'Для продажи',
            format: (val) => (val !== false ? 'Да' : 'Нет'),
        },
        {
            key: 'availableForWriteOff',
            label: 'Для списания',
            format: (val) => (val !== false ? 'Да' : 'Нет'),
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новая единица</Button>;

    // Опции для селектов
    const itemOptions = items.map((i) => ({ value: i.id, label: i.name }));
    const typeOptions = unitTypes
        .filter((t) => t.active !== false)
        .map((t) => ({ value: t.id, label: `${t.name} (${t.code || ''})` }));

    // Поля EntityModal
    const fields = [
        {
            key: 'itemId',
            fieldType: 'select',
            label: 'Товар',
            required: true,
            placeholder: 'Выберите товар',
            options: itemOptions,
        },
        {
            key: 'typeId',
            fieldType: 'select',
            label: 'Тип единицы',
            required: true,
            placeholder: 'Выберите тип',
            options: typeOptions,
        },
        {
            key: 'name',
            fieldType: 'text',
            label: 'Наименование',
            required: true,
            placeholder: 'Например: Коробка 20 шт.',
        },
        {
            key: 'multiplier',
            fieldType: 'number',
            label: 'Коэффициент',
            required: true,
            placeholder: '1',
            min: 0,
            step: 0.01,
        },
        {
            key: 'baseUnit',
            fieldType: 'checkbox',
            label: 'Базовая единица',
        },
        {
            key: 'availableForSale',
            fieldType: 'checkbox',
            label: 'Доступна для продажи',
        },
        {
            key: 'availableForWriteOff',
            fieldType: 'checkbox',
            label: 'Доступна для списания',
        },
    ];

    return (
        <div className="units-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Единицы измерения</h2>
                <div className="d-flex gap-2">
                    <Form.Select
                        value={filterItemId}
                        onChange={(e) => setFilterItemId(e.target.value)}
                        style={{ width: '220px' }}
                    >
                        <option value="">Все товары</option>
                        {items.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.name}
                            </option>
                        ))}
                    </Form.Select>
                    {addButton}
                </div>
            </div>

            <DataTable
                data={units}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={customFilters}
                clickableColumnKey="name"
            />

            <EntityModal
                show={show}
                onHide={() => setShow(false)}
                title={editing ? 'Редактирование единицы измерения' : 'Новая единица измерения'}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default Units;