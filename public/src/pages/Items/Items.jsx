import React, { useState, useEffect } from 'react';
import { Button } from 'react-bootstrap';
import {
    getCatalogItems,
    createCatalogItem,
    updateCatalogItem,
    deleteCatalogItem,
    getCategories,
    getUnits,
    createUnit, // <-- добавляем
} from '../../api/api';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import ItemModal from './ItemModal';
import CategoryTree from '../../components/CategoryTree';
import './Items.css';
import DataTable from "../components/DataTable/DataTable";

const Items = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [categories, setCategories] = useState([]);
    const [allUnits, setAllUnits] = useState([]);
    const [saving, setSaving] = useState(false);
    const [selectedCategoryId, setSelectedCategoryId] = useState(null);

    // Загрузка справочников
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [categoriesRes, unitsRes] = await Promise.all([
                    getCategories(),
                    getUnits(),
                ]);
                setCategories(Array.isArray(categoriesRes) ? categoriesRes : categoriesRes?.data || []);
                setAllUnits(Array.isArray(unitsRes) ? unitsRes : unitsRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    // Хук для создания новой единицы (будет передан в модалку)
    const handleCreateUnit = async (unitData) => {
        try {
            const response = await createUnit(unitData);
            const newUnit = response.data || response;
            // Обновляем список единиц
            setAllUnits(prev => [...prev, newUnit]);
            return newUnit;
        } catch (error) {
            console.error('CREATE UNIT ERROR:', error);
            addNotification('Ошибка создания единицы измерения', 'danger');
            throw error;
        }
    };

    // useCrud для загрузки, удаления, редактирования (без сохранения)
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
            units: [], // массив ID единиц
        },
        entityName: 'Товар',
        transformItemForEdit: (item) => ({
            ...item,
            units: item.unitIds || [], // преобразуем unitIds в массив ID
            price: item.lastPurchasePrice || '',
            categoryId: item.category?.id || '',
        }),
    });

    // Преобразуем данные: добавляем categoryId для фильтрации и упрощения доступа
    const items = rawItems.map(item => ({
        ...item,
        categoryId: item.category?.id || null,
        categoryName: item.category?.name || '—',
    }));

    // Обработчик сохранения – прямой вызов API
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const itemPayload = {
                name: payload.name,
                sku: payload.sku,
                brand: payload.brand,
                categoryId: Number(payload.categoryId) || null,
                trackingType: payload.trackingType,
                barcode: payload.barcode,
                lastPurchasePrice: Number(payload.price) || 0,
                minimumStock: Number(payload.minimumStock) || 0,
                vatRate: Number(payload.vatRate) || 0,
                vatAmount: Number(payload.vatAmount) || 0,
                receiptName: payload.receiptName,
                comment: payload.comment,
                isMarked: payload.isMarked || false,
                itemType: payload.itemType || 'PRODUCT',
                active: true,
                unitIds: payload.units || [], // <-- отправляем ID единиц
            };
            if (editing) {
                await updateCatalogItem(editing.id, itemPayload);
                addNotification('Товар обновлён', 'success');
            } else {
                await createCatalogItem(itemPayload);
                addNotification('Товар создан', 'success');
            }
            setShow(false);
            setEditing(null);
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

    // Фильтр по категории (клиентская фильтрация через customFilters)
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

    // Функция для получения названий единиц (отображаются через запятую)
    const getUnitNames = (unitIds) => {
        if (!unitIds || unitIds.length === 0) return '—';
        const names = unitIds
            .map(id => allUnits.find(u => u.id === id)?.name)
            .filter(Boolean)
            .join(', ');
        return names || '—';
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
            format: (val) => val?.toFixed(2) || '0.00',
        },
        {
            key: 'unitIds', // <-- теперь показываем все единицы
            label: 'Единицы измерения',
            getDisplayValue: (item) => getUnitNames(item.unitIds),
        },
        { key: 'barcode', label: 'Штрихкод' },
        {
            key: 'isMarked',
            label: 'Маркированная продукция',
            format: (val) => val ? 'Да' : 'Нет',
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новый товар</Button>;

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
                    onEdit={openEdit}
                    onDelete={del}
                    isMobile={isMobile}
                    customFilters={customFilters}
                />
            </div>

            <ItemModal
                show={show}
                onHide={() => setShow(false)}
                editing={editing}
                form={form}
                setForm={setForm}
                categories={categories}
                units={allUnits}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default Items;