import React, { useState, useEffect } from 'react';
import { Button } from 'react-bootstrap';
import {
    getDisposals,
    createDisposal,
    updateDisposal,
    deleteDisposal,
    getLocations,
    getUnitTypes,
    getCatalogItems,
    getCatalogLots,
} from '../../api/api';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import DisposalModal from './DisposalModal';
import { formatDateTime } from '../../functions/Functions';
import DataTable from "../components/DataTable/DataTable";

const Disposals = () => {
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
        items: disposals,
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
        getItems: getDisposals,
        createItem: createDisposal,
        updateItem: updateDisposal,
        deleteItem: deleteDisposal,
        initialForm: {
            locationId: '',
            reason: '',
            comment: '',
            lines: [],
        },
        entityName: 'Списание',
        transformPayload: (data) => ({
            locationId: Number(data.locationId),
            reason: data.reason || '',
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
        { key: 'docNumber', label: '№ документа' },
        { key: 'createdAt', label: 'Дата', format: (val) => val ? formatDateTime(val) : '—' },
        {
            key: 'locationId',
            label: 'Склад',
            getDisplayValue: (item) => getLocationName(item.locationId),
        },
        { key: 'reason', label: 'Причина' },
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

    const addButton = <Button onClick={openAdd}>+ Новое списание</Button>;

    return (
        <>
            <DataTable
                data={disposals}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={addButton}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={{}}
            />
            <DisposalModal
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

export default Disposals;