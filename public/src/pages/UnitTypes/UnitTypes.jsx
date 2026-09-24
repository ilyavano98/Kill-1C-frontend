import React, { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getUnitTypes,
    createUnitType,
    updateUnitType,
    deleteUnitType,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import './UnitTypes.css';

const UnitTypes = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [saving, setSaving] = useState(false);
    const [filterName, setFilterName] = useState('');

    const {
        items: unitTypes,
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
        getItems: getUnitTypes,
        createItem: createUnitType,
        updateItem: updateUnitType,
        deleteItem: deleteUnitType,
        initialForm: {
            code: '',
            name: '',
            active: true,
        },
        entityName: 'Тип единицы измерения',
        transformPayload: (data) => ({
            code: data.code,
            name: data.name,
            active: data.active !== undefined ? data.active : true,
        }),
        transformItemForEdit: (item) => ({
            ...item,
        }),
    });

    // Обработчик сохранения
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const data = {
                code: payload.code,
                name: payload.name,
                active: payload.active !== undefined ? payload.active : true,
            };
            if (editing) {
                await updateUnitType(editing.id, data);
                addNotification('Тип единицы измерения обновлён', 'success');
            } else {
                await createUnitType(data);
                addNotification('Тип единицы измерения создан', 'success');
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

    // Фильтр по названию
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
        {
            key: 'code',
            fieldType: 'text',
            label: 'Код',
            required: true,
            placeholder: 'Например: BOX, PIECE',
        },
        {
            key: 'name',
            fieldType: 'text',
            label: 'Название*',
            required: true,
            placeholder: 'Например: Коробка',
        },
        { key: 'active', fieldType: 'checkbox', label: 'Активен' },
    ];

    const addButton = <Button onClick={openAdd}>+ Новый тип</Button>;

    return (
        <div className="unit-types-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Типы единиц измерения</h2>
                <div className="d-flex gap-2">
                    <Form.Control
                        type="text"
                        placeholder="Поиск по названию..."
                        value={filterName}
                        onChange={(e) => setFilterName(e.target.value)}
                        style={{ width: '200px' }}
                    />
                    {addButton}
                </div>
            </div>

            <DataTable
                data={unitTypes}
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
                title={editing ? 'Редактирование типа единицы' : 'Новый тип единицы'}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default UnitTypes;