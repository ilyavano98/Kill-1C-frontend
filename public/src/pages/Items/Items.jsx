import React, { useState, useEffect, useRef } from 'react';
import { Button } from 'react-bootstrap';
import {
    getCatalogItems,
    createCatalogItem,
    updateCatalogItem,
    deleteCatalogItem,
    getCategories,
    getUnitTypes,
    getItemUnits,
    createItemUnit,
    updateUnit,
    deleteUnit,
} from '../../api/api';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import ItemModal from './ItemModal';
import CategoryTree from '../../components/CategoryTree';
import './Items.css';
import DataTable from '../components/DataTable/DataTable';

const Items = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [categories, setCategories] = useState([]);
    const [unitTypes, setUnitTypes] = useState([]);
    const [saving, setSaving] = useState(false);
    const [selectedCategoryId, setSelectedCategoryId] = useState(null);

    // Оригинальные единицы редактируемого товара (для diff при сохранении)
    const originalUnitsRef = useRef([]);

    // Загрузка справочников
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [categoriesRes, unitTypesRes] = await Promise.all([
                    getCategories(),
                    getUnitTypes(),
                ]);
                setCategories(Array.isArray(categoriesRes) ? categoriesRes : categoriesRes?.data || []);
                setUnitTypes(Array.isArray(unitTypesRes) ? unitTypesRes : unitTypesRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    // useCrud
    const {
        items: rawItems,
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
        getItems: getCatalogItems,
        deleteItem: deleteCatalogItem,
        initialForm: {
            name: '',
            sku: '',
            brand: '',
            categoryId: '',
            trackingType: 'QUANTITY',
            barcode: '',
            price: '',
            minimumStock: 0,
            vatRate: 0,
            vatAmount: 0,
            receiptName: '',
            comment: '',
            isMarked: false,
            itemType: 'PRODUCT',
            units: [],
        },
        entityName: 'Товар',
        transformItemForEdit: (item) => ({
            ...item,
            units: [], // заполним асинхронно ниже
            price: item.lastPurchasePrice || '',
            categoryId: item.category?.id || '',
            trackingType: item.trackingType || 'QUANTITY',
            itemType: item.itemType || 'PRODUCT',
            minimumStock: item.minimumStock || 0,
            vatRate: item.vatRate || 0,
            vatAmount: item.vatAmount || 0,
        }),
    });

    // Расширенный openEdit — сразу подтягиваем единицы товара
    const handleEdit = async (item) => {
        openEdit(item);
        try {
            const res = await getItemUnits(item.id);
            // поддержка разных форматов ответа
            let list = [];
            if (Array.isArray(res)) list = res;
            else if (Array.isArray(res?.data)) list = res.data;
            else if (Array.isArray(res?.data?.content)) list = res.data.content;
            else if (Array.isArray(res?.content)) list = res.content;

            const normalizedUnits = list.map((u) => ({
                id: u.id,
                typeId: u.type?.id || u.typeId || '',
                name: u.name || '',
                multiplier: u.multiplier ?? 1,
                baseUnit: !!u.baseUnit,
                availableForSale: u.availableForSale !== false,
                availableForWriteOff: u.availableForWriteOff !== false,
            }));

            originalUnitsRef.current = normalizedUnits;
            setForm((prev) => ({ ...prev, units: normalizedUnits }));
        } catch (e) {
            console.error('LOAD ITEM UNITS ERROR:', e);
            originalUnitsRef.current = [];
            setForm((prev) => ({ ...prev, units: [] }));
        }
    };

    // Создание
    const handleAdd = () => {
        originalUnitsRef.current = [];
        openAdd();
    };

    // Преобразование сырых данных для таблицы
    const items = rawItems.map((item) => ({
        ...item,
        categoryId: item.category?.id || null,
        categoryName: item.category?.name || '—',
    }));

    // Синхронизация единиц: удаляем убранные, обновляем изменённые, создаём новые
    const syncUnits = async (itemId, newUnits, oldUnits) => {
        const oldIds = new Set(oldUnits.map((u) => u.id).filter(Boolean));
        const newIds = new Set(newUnits.map((u) => u.id).filter(Boolean));

        // 1. Удалить единицы, которых нет в новом списке
        for (const oldUnit of oldUnits) {
            if (oldUnit.id && !newIds.has(oldUnit.id)) {
                try {
                    await deleteUnit(oldUnit.id);
                } catch (e) {
                    console.error('DELETE UNIT ERROR:', oldUnit.id, e);
                }
            }
        }

        // 2. Обновить/создать
        for (const unit of newUnits) {
            const payload = {
                typeId: Number(unit.typeId),
                name: unit.name,
                multiplier: Number(unit.multiplier),
                baseUnit: !!unit.baseUnit,
                availableForSale: !!unit.availableForSale,
                availableForWriteOff: !!unit.availableForWriteOff,
            };

            if (unit.id && oldIds.has(unit.id)) {
                // Обновляем существующую
                try {
                    await updateUnit(unit.id, payload);
                } catch (e) {
                    console.error('UPDATE UNIT ERROR:', unit.id, e);
                }
            } else if (!unit.id) {
                // Создаём новую через специальный эндпоинт привязки
                try {
                    await createItemUnit(itemId, payload);
                } catch (e) {
                    console.error('CREATE ITEM UNIT ERROR:', e);
                    throw e;
                }
            }
        }
    };

    // Сохранение
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const itemPayload = {
                name: payload.name,
                sku: payload.sku || '',
                brand: payload.brand || '',
                categoryId: payload.categoryId ? Number(payload.categoryId) : null,
                trackingType: payload.trackingType || 'QUANTITY',
                barcode: payload.barcode || '',
                lastPurchasePrice: Number(payload.price) || 0,
                minimumStock: Number(payload.minimumStock) || 0,
                vatRate: Number(payload.vatRate) || 0,
                vatAmount: Number(payload.vatAmount) || 0,
                receiptName: payload.receiptName || '',
                comment: payload.comment || '',
                isMarked: payload.isMarked || false,
                itemType: payload.itemType || 'PRODUCT',
                active: true,
            };

            let itemId;
            if (editing) {
                await updateCatalogItem(editing.id, itemPayload);
                itemId = editing.id;
            } else {
                const response = await createCatalogItem(itemPayload);
                itemId = response?.id || response?.data?.id;
            }

            // Синхронизация единиц
            const newUnits = payload.units || [];
            const oldUnits = originalUnitsRef.current || [];
            await syncUnits(itemId, newUnits, oldUnits);

            addNotification(editing ? 'Товар обновлён' : 'Товар создан', 'success');

            setShow(false);
            setEditing(null);
            originalUnitsRef.current = [];
            setForm({
                name: '',
                sku: '',
                brand: '',
                categoryId: '',
                trackingType: 'QUANTITY',
                barcode: '',
                price: '',
                minimumStock: 0,
                vatRate: 0,
                vatAmount: 0,
                receiptName: '',
                comment: '',
                isMarked: false,
                itemType: 'PRODUCT',
                units: [],
            });
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        } finally {
            setSaving(false);
        }
    };

    // Фильтр по категории
    const customFilters = {};
    if (selectedCategoryId) {
        customFilters.categoryId = selectedCategoryId;
    }

    // Функции отображения
    const getTrackingTypeText = (type) => {
        const map = {
            QUANTITY: 'Количественный',
            BATCH: 'Партионный',
            SERIAL: 'Серийный',
            BATCH_AND_SERIAL: 'Партионно-серийный',
        };
        return map[type] || type || '—';
    };

    const getBaseUnitName = (item) => {
        // Пока просто показываем названия через unitIds (нужен доп. запрос).
        // Простой вариант: считать по unitIds количество
        if (!item.unitIds || item.unitIds.length === 0) return '—';
        return `${item.unitIds.length} ед.`;
    };

    const columns = [
        { key: 'id', label: '№' },
        { key: 'name', label: 'Наименование' },
        { key: 'sku', label: 'Артикул' },
        {
            key: 'categoryName',
            label: 'Категория',
            getDisplayValue: (item) => item.categoryName || '—',
        },
        {
            key: 'trackingType',
            label: 'Серия',
            getDisplayValue: (item) => getTrackingTypeText(item.trackingType),
        },
        {
            key: 'lastPurchasePrice',
            label: 'Стоимость, руб.',
            format: (val) => (val != null ? Number(val).toFixed(2) : '0.00'),
        },
        {
            key: 'unitIds',
            label: 'Единицы',
            getDisplayValue: (item) => getBaseUnitName(item),
        },
        { key: 'barcode', label: 'Штрихкод' },
        {
            key: 'isMarked',
            label: 'Маркированная',
            format: (val) => (val ? 'Да' : 'Нет'),
        },
    ];

    const addButton = <Button onClick={handleAdd}>+ Новый товар</Button>;

    return (
        <div className="items-page">
            <div className="items-sidebar">
                <h6 className="mb-2">Категории</h6>
                <CategoryTree
                    categories={categories}
                    selectedId={selectedCategoryId}
                    onSelect={setSelectedCategoryId}
                />
            </div>
            <div className="items-table">
                <DataTable
                    data={items}
                    columns={columns}
                    idField="id"
                    itemsPerPage={12}
                    addButton={addButton}
                    onEdit={handleEdit}
                    onDelete={del}
                    isMobile={isMobile}
                    customFilters={customFilters}
                />
            </div>

            <ItemModal
                show={show}
                onHide={() => {
                    setShow(false);
                    setEditing(null);
                    originalUnitsRef.current = [];
                }}
                editing={editing}
                form={form}
                setForm={setForm}
                categories={categories}
                unitTypes={unitTypes}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default Items;