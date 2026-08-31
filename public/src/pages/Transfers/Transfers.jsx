import React, { useState, useEffect } from 'react';
import { Button } from 'react-bootstrap';
import {
    getTransfers,
    createTransfer,
    updateTransfer,
    deleteTransfer,
    getLocations,
    getUnitTypes,
    getCatalogItems,
    getCatalogLots,
} from '../../api/api';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import TransferModal from './TransferModal';
import { formatDateTime } from '../../functions/Functions';
import DataTable from "../components/DataTable/DataTable";

const Transfers = () => {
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
        items: transfers,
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
        getItems: getTransfers,
        createItem: createTransfer,
        updateItem: updateTransfer,
        deleteItem: deleteTransfer,
        initialForm: {
            sourceId: '',
            destinationId: '',
            comment: '',
            lines: [],
        },
        entityName: 'Перемещение',
        transformPayload: (data) => ({
            sourceId: Number(data.sourceId),
            destinationId: Number(data.destinationId),
            comment: data.comment || '',
            lines: data.lines.map(line => ({
                lotId: Number(line.lotId),
                unitId: Number(line.unitId),
                quantity: Number(line.quantity),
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
    const getTotalQuantity = (item) => {
        if (!item.lines) return 0;
        return item.lines.reduce((acc, l) => acc + l.quantity, 0);
    };
    const getAuthorName = (item) => item.authorName || '—';

    const columns = [
        { key: 'number', label: '№ документа' },
        { key: 'createdAt', label: 'Дата', format: (val) => val ? formatDateTime(val) : '—' },
        {
            key: 'sourceId',
            label: 'Откуда',
            getDisplayValue: (item) => getLocationName(item.sourceId),
        },
        {
            key: 'destinationId',
            label: 'Куда',
            getDisplayValue: (item) => getLocationName(item.destinationId),
        },
        {
            key: 'totalQuantity',
            label: 'Кол-во',
            getDisplayValue: (item) => getTotalQuantity(item),
        },
        { key: 'comment', label: 'Комментарий' },
        {
            key: 'authorName',
            label: 'Автор',
            getDisplayValue: (item) => getAuthorName(item),
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новое перемещение</Button>;

    return (
        <>
            <DataTable
                data={transfers}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={addButton}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={{}}
            />
            <TransferModal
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

export default Transfers;