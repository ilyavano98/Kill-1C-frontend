import React, { useState, useEffect } from 'react';
import { Button, Spinner } from 'react-bootstrap';
import { DataTable } from '../components/DataTable/DataTable';
import EntityModal from '../components/EntityModal';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';

const EntityList = ({
                        id,
                        entityName,
                        getItems,
                        createItem,
                        updateItem,
                        deleteItem,
                        fields,
                        columns,
                    }) => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({});

    const load = async () => {
        setLoading(true);
        try {
            const data = await getItems(id);
            setItems(Array.isArray(data) ? data : data?.data || []);
        } catch (e) {
            console.error(`LOAD ${entityName} ERROR:`, e);
            addNotification(`Ошибка загрузки ${entityName}`, 'danger');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, [id]);

    const handleSave = async (payload) => {
        setSaving(true);
        try {
            if (editing) {
                await updateItem(id, editing.id, payload);
                addNotification(`${entityName} обновлён`, 'success');
            } else {
                await createItem(id, payload);
                addNotification(`${entityName} создан`, 'success');
            }
            setShowModal(false);
            setEditing(null);
            setForm({});
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification(`Ошибка сохранения ${entityName}`, 'danger');
        } finally {
            setSaving(false);
        }
    };

    const openAdd = () => {
        setEditing(null);
        const initial = {};
        fields.forEach(f => { initial[f.key] = f.default !== undefined ? f.default : ''; });
        setForm(initial);
        setShowModal(true);
    };

    const openEdit = (item) => {
        setEditing(item);
        setForm(item);
        setShowModal(true);
    };

    const del = async (itemId) => {
        if (!window.confirm(`Удалить ${entityName}?`)) return;
        try {
            await deleteItem(id, itemId);
            addNotification(`${entityName} удалён`, 'success');
            await load();
        } catch (e) {
            console.error('DELETE ERROR:', e);
            addNotification(`Ошибка удаления ${entityName}`, 'danger');
        }
    };

    const addButton = <Button onClick={openAdd}>+ Добавить {entityName}</Button>;

    if (loading) {
        return <Spinner animation="border" variant="primary" size="sm" />;
    }

    return (
        <div>
            <div className="d-flex justify-content-end mb-2">
                {addButton}
            </div>
            <DataTable
                data={items}
                columns={columns}
                idField="id"
                itemsPerPage={5}
                addButton={null}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
            />
            <EntityModal
                show={showModal}
                onHide={() => setShowModal(false)}
                title={editing ? `Редактирование ${entityName}` : `Новый ${entityName}`}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving}
            />
        </div>
    );
};

export default EntityList;