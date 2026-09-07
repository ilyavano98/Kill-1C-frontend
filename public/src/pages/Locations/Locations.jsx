import React, { useState, useEffect, useMemo } from 'react';
import { Button } from 'react-bootstrap';
import {
    getLocations,
    createLocation,
    updateLocation,
    deleteLocation,
} from '../../api/api';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import LocationsTree from './LocationsTree';
import './Locations.css';

const Locations = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [locations, setLocations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({
        code: '',
        name: '',
        type: 'WAREHOUSE',
        parentId: '',
        address: '',
        active: true,
    });
    const [saving, setSaving] = useState(false);

    const loadData = async () => {
        setLoading(true);
        try {
            const data = await getLocations();
            // Данные приходят в формате [ { id, code, name, type, parentId, address, active, ... } ]
            setLocations(Array.isArray(data) ? data : data?.data || []);
        } catch (e) {
            console.error('LOAD LOCATIONS ERROR:', e);
            addNotification('Ошибка загрузки мест хранения', 'danger');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Строим дерево на основе parentId
    const buildTree = (parentId = null) => {
        return locations
            .filter(loc => loc.parentId === parentId)
            .map(loc => ({
                ...loc,
                children: buildTree(loc.id),
            }));
    };

    const treeData = useMemo(() => buildTree(null), [locations]);

    const handleSave = async (payload) => {
        console.log(payload);
        if (!payload) {
            addNotification('Ошибка: данные формы не переданы', 'danger');
            return;
        }
        setSaving(true);
        try {
            const data = {
                code: payload.code,
                name: payload.name,
                type: payload.type,
                parentId: payload.parentId ? Number(payload.parentId) : null,
                address: payload.address || '',
                active: payload.active !== undefined ? payload.active : true,
            };
            if (editing) {
                await updateLocation(editing.id, data);
                addNotification('Место хранения обновлено', 'success');
            } else {
                await createLocation(data);
                addNotification('Место хранения создано', 'success');
            }
            setShowModal(false);
            setEditing(null);
            setForm({
                code: '',
                name: '',
                type: 'WAREHOUSE',
                parentId: '',
                address: '',
                active: true,
            });
            await loadData();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        } finally {
            setSaving(false);
        }
    };

    const openCreate = (parentId = null, type = 'WAREHOUSE') => {
        setEditing(null);
        setForm({
            code: '',
            name: '',
            type: type,
            parentId: parentId || '',
            address: '',
            active: true,
        });
        setShowModal(true);
    };

    const openEdit = (item) => {
        setEditing(item);
        setForm({
            code: item.code || '',
            name: item.name || '',
            type: item.type || 'WAREHOUSE',
            parentId: item.parentId || '',
            address: item.address || '',
            active: item.active !== false,
        });
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Удалить место хранения? Это также удалит все дочерние элементы (если есть).')) return;
        try {
            await deleteLocation(id);
            addNotification('Место хранения удалено', 'success');
            await loadData();
        } catch (e) {
            console.error('DELETE ERROR:', e);
            addNotification('Ошибка удаления', 'danger');
        }
    };

    // Опции для родителя
    const parentOptions = locations
        .filter(loc => loc.active !== false && loc.id !== editing?.id)
        .map(loc => ({ value: loc.id, label: `${loc.name} (${loc.code})` }));

    const fields = [
        { key: 'code', fieldType: 'text', label: 'Код', required: true, placeholder: 'Введите код' },
        { key: 'name', fieldType: 'text', label: 'Название', required: true, placeholder: 'Введите название' },
        {
            key: 'type',
            fieldType: 'select',
            label: 'Тип',
            required: true,
            options: [
                { value: 'WAREHOUSE', label: 'Склад' },
                { value: 'STORE', label: 'Магазин' },
                { value: 'OFFICE', label: 'Офис' },
                { value: 'TRANSIT', label: 'Транзит' },
                { value: 'QUARANTINE', label: 'Карантин' },
                { value: 'WRITE_OFF', label: 'Зона списания' },
                { value: 'STORAGE_BIN', label: 'Ячейка' },
            ],
        },
        {
            key: 'parentId',
            fieldType: 'select',
            label: 'Родительский склад',
            required: false,
            options: [{ value: '', label: 'Нет родителя' }, ...parentOptions],
        },
        { key: 'address', fieldType: 'text', label: 'Адрес', required: false, placeholder: 'Введите адрес' },
        { key: 'active', fieldType: 'checkbox', label: 'Активно' },
    ];

    return (
        <div className="locations-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Склады и места хранения</h2>
                <Button variant="primary" onClick={() => openCreate(null, 'WAREHOUSE')}>
                    + Новый склад
                </Button>
            </div>

            <LocationsTree
                data={treeData}
                loading={loading}
                onAddChild={openCreate}
                onEdit={openEdit}
                onDelete={handleDelete}
                isMobile={isMobile}
            />

            <EntityModal
                show={showModal}
                onHide={() => setShowModal(false)}
                title={editing ? 'Редактирование места хранения' : 'Новое место хранения'}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving}
            />
        </div>
    );
};

export default Locations;