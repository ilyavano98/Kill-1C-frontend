import React, { useState, useEffect } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getUnits,
    createUnit,
    updateUnit,
    deleteUnit,
    getCatalogItems,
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
    const [saving, setSaving] = useState(false);

    // Загрузка товаров для фильтра
    useEffect(() => {
        const loadItems = async () => {
            try {
                const data = await getCatalogItems();
                setItems(Array.isArray(data) ? data : data?.data || []);
            } catch (e) {
                console.error('LOAD ITEMS ERROR:', e);
                addNotification('Ошибка загрузки товаров', 'danger');
            }
        };
        loadItems();
    }, [addNotification]);

    // useCrud для загрузки, удаления, редактирования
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
            name: '',
            multiplier: 1,
            baseUnit: false,
            forSale: false,
            forWriteOff: false,
        },
        entityName: 'Единица измерения',
        transformItemForEdit: (item) => ({
            ...item,
            itemId: item.item?.id || '',
        }),
    });

    // Обработчик сохранения
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const data = {
                itemId: Number(payload.itemId),
                name: payload.name,
                multiplier: Number(payload.multiplier) || 1,
                baseUnit: payload.baseUnit || false,
                forSale: payload.forSale || false,
                forWriteOff: payload.forWriteOff || false,
            };
            if (editing) {
                await updateUnit(editing.id, data);
                addNotification('Единица измерения обновлена', 'success');
            } else {
                await createUnit(data);
                addNotification('Единица измерения создана', 'success');
            }
            setShow(false);
            setEditing(null);
            setForm({
                itemId: '',
                name: '',
                multiplier: 1,
                baseUnit: false,
                forSale: false,
                forWriteOff: false,
            });
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        } finally {
            setSaving(false);
        }
    };

    // Фильтр по товару (передаём в customFilters DataTable)
    const [filterItemId, setFilterItemId] = useState('');

    const customFilters = {};
    if (filterItemId) {
        customFilters.itemId = filterItemId;
    }

    // Функции отображения
    const getItemName = (id) => items.find(i => i.id === id)?.name || '—';

    const columns = [
        { key: 'id', label: 'ID' },
        {
            key: 'itemId',
            label: 'Товар',
            getDisplayValue: (item) => getItemName(item.itemId),
        },
        { key: 'name', label: 'Наименование' },
        { key: 'multiplier', label: 'Коэффициент' },
        {
            key: 'baseUnit',
            label: 'Базовая',
            format: (val) => val ? 'Да' : 'Нет',
        },
        {
            key: 'forSale',
            label: 'Для продажи',
            format: (val) => val ? 'Да' : 'Нет',
        },
        {
            key: 'forWriteOff',
            label: 'Для списания',
            format: (val) => val ? 'Да' : 'Нет',
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новая единица</Button>;

    // Поля для EntityModal
    const itemOptions = items.map(i => ({ value: i.id, label: i.name }));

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
            key: 'name',
            fieldType: 'text',
            label: 'Наименование',
            required: true,
            placeholder: 'Введите наименование',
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
            key: 'forSale',
            fieldType: 'checkbox',
            label: 'Для продажи',
        },
        {
            key: 'forWriteOff',
            fieldType: 'checkbox',
            label: 'Для списания',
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
                        style={{ width: '200px' }}
                    >
                        <option value="">Все товары</option>
                        {items.map(item => (
                            <option key={item.id} value={item.id}>{item.name}</option>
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