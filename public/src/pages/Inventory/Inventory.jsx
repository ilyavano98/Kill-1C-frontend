import React, { useState, useEffect } from 'react';
import { Button } from 'react-bootstrap';
import {
    getInventoryCounts,
    createInventoryCount,
    updateInventoryCount,
    deleteInventoryCount,
    getLocations,
    getUnitTypes,
    getCatalogItems,
    getCatalogLots,
} from '../../api/api';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import InventoryModal from './InventoryModal';
import { formatDateTime } from '../../functions/Functions';
import DataTable from "../components/DataTable/DataTable";

const Inventory = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();

    const [locations, setLocations] = useState([]);
    const [unitTypes, setUnitTypes] = useState([]);
    const [items, setItems] = useState([]);
    const [lots, setLots] = useState([]);

    useEffect(() => {
        const loadDicts = async () => {
            try {
                const [locationsRes, unitTypesRes, itemsRes, lotsRes] = await Promise.all([
                    getLocations(),
                    getUnitTypes(),
                    getCatalogItems(),
                    getCatalogLots(),
                ]);
                setLocations(Array.isArray(locationsRes) ? locationsRes : locationsRes?.data || []);
                setUnitTypes(Array.isArray(unitTypesRes) ? unitTypesRes : unitTypesRes?.data || []);
                setItems(Array.isArray(itemsRes) ? itemsRes : itemsRes?.data || []);
                setLots(Array.isArray(lotsRes) ? lotsRes : lotsRes?.data || []);
            } catch (e) {
                console.error('LOAD DICTS ERROR:', e);
                addNotification('Ошибка загрузки справочников', 'danger');
            }
        };
        loadDicts();
    }, [addNotification]);

    const {
        items: inventoryCounts,
        loading,
        form,
        setForm,
        show,
        setShow,
        editing,
        save,
        del,
        openEdit,
        openAdd,
    } = useCrud({
        getItems: getInventoryCounts,
        createItem: createInventoryCount,
        updateItem: updateInventoryCount,
        deleteItem: deleteInventoryCount,
        initialForm: {
            locationId: '',
            comment: '',
            lines: [],
        },
        entityName: 'Инвентаризация',
        transformPayload: (data) => ({
            locationId: Number(data.locationId),
            comment: data.comment || '',
            lines: data.lines.map(line => ({
                lotId: Number(line.lotId),
                actualQuantity: Number(line.actualQuantity),
                manualPrice: Number(line.manualPrice),
            })),
        }),
        transformItemForEdit: (item) => ({
            ...item,
            lines: item.lines || [],
        }),
    });

    const handleSave = (payload) => {
        setForm(payload);
        save();
    };

    const getLocationName = (id) => locations.find(l => l.id === id)?.name || '—';
    const getTotalItems = (item) => {
        if (!item.lines) return 0;
        return item.lines.length;
    };
    const getAuthorName = (item) => item.authorName || '—';

    const columns = [
        { key: 'number', label: '№ документа' },
        { key: 'createdAt', label: 'Дата', format: (val) => val ? formatDateTime(val) : '—' },
        {
            key: 'locationId',
            label: 'Склад',
            getDisplayValue: (item) => getLocationName(item.locationId),
        },
        {
            key: 'totalItems',
            label: 'Кол-во позиций',
            getDisplayValue: (item) => getTotalItems(item),
        },
        { key: 'comment', label: 'Комментарий' },
        {
            key: 'authorName',
            label: 'Автор',
            getDisplayValue: (item) => getAuthorName(item),
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новая инвентаризация</Button>;

    return (
        <>
            <DataTable
                data={inventoryCounts}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={addButton}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={{}}
            />
            <InventoryModal
                show={show}
                onHide={() => setShow(false)}
                editing={editing}
                form={form}
                setForm={setForm}
                locations={locations}
                unitTypes={unitTypes}
                items={items}
                lots={lots}
                onSave={handleSave}
                loading={loading}
            />
        </>
    );
};

export default Inventory;