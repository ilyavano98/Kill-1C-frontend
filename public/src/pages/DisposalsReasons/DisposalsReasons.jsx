import React, { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getDisposalReasons,
    createDisposalReason,
    updateDisposalReason,
    deleteDisposalReason,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import './DisposalsReasons.css';

const DisposalReasons = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [saving, setSaving] = useState(false);
    const [filterName, setFilterName] = useState('');

    const {
        items: reasons,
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
        getItems: getDisposalReasons,
        createItem: createDisposalReason,
        updateItem: updateDisposalReason,
        deleteItem: deleteDisposalReason,
        initialForm: {
            code: '',
            name: '',
            active: true,
        },
        entityName: 'Причина списания',
        transformPayload: (data) => ({
            code: data.code,
            name: data.name,
            active: data.active !== undefined ? data.active : true,
        }),
        transformItemForEdit: (item) => ({
            ...item,
        }),
    });

    // Обработчик сохранения – поверх useCrud, чтобы добавить уведомления и управление состоянием
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const data = {
                code: payload.code,
                name: payload.name,
                active: payload.active !== undefined ? payload.active : true,
            };
            if (editing) {
                await updateDisposalReason(editing.id, data);
                addNotification('Причина списания обновлена', 'success');
            } else {
                await createDisposalReason(data);
                addNotification('Причина списания создана', 'success');
            }
            setShow(false);
            setEditing(null);
            setForm({
                code: '',
                name: '',
                active: true,
            });
            await load();
        } catch (e) {
            console.error('SAVE ERROR:', e);
            addNotification('Ошибка сохранения', 'danger');
        } finally {
            setSaving(false);
        }
    };

    // Фильтр по названию или коду
    const customFilters = {};
    if (filterName) {
        customFilters.name = filterName;
    }

    const columns = [
        { key: 'id', label: 'ID' },
        { key: 'code', label: 'Код' },
        { key: 'name', label: 'Название' },
        {
            key: 'active',
            label: 'Активен',
            format: (val) => (val ? 'Да' : 'Нет'),
        },
    ];

    const fields = [
        { key: 'code', fieldType: 'text', label: 'Код', required: true, placeholder: 'Уникальный код' },
        { key: 'name', fieldType: 'text', label: 'Название*', required: true, placeholder: 'Например, Повреждение' },
        { key: 'active', fieldType: 'checkbox', label: 'Активен' },
    ];

    const addButton = <Button onClick={openAdd}>+ Новая причина</Button>;

    return (
        <div className="disposal-reasons-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Причины списания</h2>
                <div className="d-flex gap-2">
                    <Form.Control
                        type="text"
                        placeholder="Поиск по названию или коду..."
                        value={filterName}
                        onChange={(e) => setFilterName(e.target.value)}
                        style={{ width: '200px' }}
                    />
                    {addButton}
                </div>
            </div>

            <DataTable
                data={reasons}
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
                title={editing ? 'Редактирование причины списания' : 'Новая причина списания'}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default DisposalReasons;