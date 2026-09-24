import React, { useState, useEffect } from 'react';
import { Button } from 'react-bootstrap';
import {
    getReceipts,
    createReceipt,
    updateReceipt,
    deleteReceipt,
    getLocations,
    getUnits,
    getCatalogItems,
    getCatalogLots,
    getCategories,
    createCatalogLot
} from '../../api/api';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import ReceiptModal from './ReceiptModal';
import { formatDateTime } from '../../functions/Functions';
import DataTable from "../components/DataTable/DataTable";

const Receipts = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [locations, setLocations] = useState([]);
    const [units, setUnits] = useState([]);
    const [items, setItems] = useState([]);
    const [lots, setLots] = useState([]);
    const [categories, setCategories] = useState([]);
    const [saving, setSaving] = useState(false);

    // Загрузка справочников
    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [locationsRes, unitsRes, itemsRes, lotsRes, categoriesRes] = await Promise.all([
                    getLocations(),
                    getUnits(),
                    getCatalogItems(),
                    getCatalogLots(),
                    getCategories(),
                ]);
                setLocations(Array.isArray(locationsRes) ? locationsRes : locationsRes?.data || []);
                setUnits(Array.isArray(unitsRes) ? unitsRes : unitsRes?.data || []);
                setItems(Array.isArray(itemsRes) ? itemsRes : itemsRes?.data || []);
                setLots(Array.isArray(lotsRes) ? lotsRes : lotsRes?.data || []);
                setCategories(Array.isArray(categoriesRes) ? categoriesRes : categoriesRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    // useCrud для загрузки, удаления, редактирования (без сохранения)
    const {
        items: receipts,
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
        getItems: getReceipts,
        deleteItem: deleteReceipt,
        initialForm: {
            locationId: '',
            comment: '',
            createdAt: new Date().toISOString().slice(0, 10),
            operationDate: new Date().toISOString().slice(0, 10),
            lines: [],
        },
        entityName: 'Поступление',
        transformItemForEdit: (item) => ({
            ...item,
            createdAt: item.createdAt ? item.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
            operationDate: item.operationDate ? item.operationDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
            lines: item.lines || [],
        }),
    });

    // Обработчик сохранения – прямой вызов API
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const transformed = {
                locationId: Number(payload.locationId),
                comment: payload.comment || '',
                createdAt: payload.createdAt || new Date().toISOString().slice(0, 10),
                operationDate: payload.operationDate || new Date().toISOString().slice(0, 10),
                lines: payload.lines.map(line => ({
                    lotId: Number(line.lotId),
                    unitId: Number(line.unitId),
                    quantity: Number(line.quantity),
                    price: Number(line.price),
                    categoryId: Number(line.categoryId),
                })),
            };
            if (editing) {
                await updateReceipt(editing.id, transformed);
                addNotification('Поступление обновлено', 'success');
            } else {
                await createReceipt(transformed);
                addNotification('Поступление создано', 'success');
            }
            setShow(false);
            setEditing(null);
            setForm({
                locationId: '',
                comment: '',
                createdAt: new Date().toISOString().slice(0, 10),
                operationDate: new Date().toISOString().slice(0, 10),
                lines: [],
            });
            await load(); // обновляем таблицу
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        } finally {
            setSaving(false);
        }
    };
    // Функция создания партии через API
    const handleCreateLot = async (data) => {
        const res = await createCatalogLot(data);
        const newLot = res?.data || res;
        return newLot;
    };

    // Колбэк для обновления локального списка партий
    const handleLotCreated = (newLot) => {
        setLots((prev) => [...prev, newLot]);
    };

    // Функции отображения
    const getLocationName = (id) => locations.find(l => l.id === id)?.name || '—';
    const getTotalSum = (item) => {
        if (!item.lines) return 0;
        return item.lines.reduce((acc, l) => acc + (l.quantity * l.price), 0);
    };
    const getAuthorName = (item) => item.authorName || '—';

    const columns = [
        { key: 'number', label: '№ документа' },
        { key: 'createdAt', label: 'Дата создания', format: (val) => val ? formatDateTime(val) : '—' },
        { key: 'operationDate', label: 'Дата операции', format: (val) => val ? formatDateTime(val) : '—' },
        {
            key: 'locationId',
            label: 'Склад',
            getDisplayValue: (item) => getLocationName(item.locationId),
        },
        {
            key: 'totalSum',
            label: 'Сумма, ₽',
            getDisplayValue: (item) => getTotalSum(item).toFixed(2),
        },
        { key: 'comment', label: 'Комментарий' },
        {
            key: 'authorName',
            label: 'Автор',
            getDisplayValue: (item) => getAuthorName(item),
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новое поступление</Button>;

    return (
        <>
            <DataTable
                data={receipts}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={addButton}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={{}}
            />

            <ReceiptModal
                show={show}
                onHide={() => setShow(false)}
                editing={editing}
                form={form}
                setForm={setForm}
                locations={locations}
                units={units}
                items={items}
                lots={lots}
                categories={categories}
                onSave={handleSave}
                onCreateLot={handleCreateLot}
                onLotCreated={handleLotCreated}
                loading={saving || loading}
            />
        </>
    );
};

export default Receipts;