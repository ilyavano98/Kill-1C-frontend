import React, { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getSuppliers,
    createSupplier,
    updateSupplier,
    deleteSupplier,
} from '../../api/api';
import DataTable from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import './Purchasing.css';

const Suppliers = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [saving, setSaving] = useState(false);
    const [filterName, setFilterName] = useState('');

    const {
        items: suppliers,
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
        getItems: getSuppliers,
        createItem: createSupplier,
        updateItem: updateSupplier,
        deleteItem: deleteSupplier,
        initialForm: {
            code: '',
            name: '',
            taxId: '',
            registrationCode: '',
            email: '',
            phone: '',
            currency: 'RUB',
            defaultLeadTimeDays: 5,
            active: true,
        },
        entityName: 'Поставщик',
        transformPayload: (data) => ({
            code: data.code,
            name: data.name,
            taxId: data.taxId || '',
            registrationCode: data.registrationCode || '',
            email: data.email || '',
            phone: data.phone || '',
            currency: data.currency || 'RUB',
            defaultLeadTimeDays: Number(data.defaultLeadTimeDays) || 5,
            active: data.active !== undefined ? data.active : true,
        }),
        transformItemForEdit: (item) => ({
            ...item,
            defaultLeadTimeDays: item.defaultLeadTimeDays || 5,
        }),
    });

    // Обработчик сохранения – поверх useCrud, чтобы добавить уведомления и управление состоянием
    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const data = {
                code: payload.code,
                name: payload.name,
                taxId: payload.taxId || '',
                registrationCode: payload.registrationCode || '',
                email: payload.email || '',
                phone: payload.phone || '',
                currency: payload.currency || 'RUB',
                defaultLeadTimeDays: Number(payload.defaultLeadTimeDays) || 5,
                active: payload.active !== undefined ? payload.active : true,
            };
            if (editing) {
                await updateSupplier(editing.id, data);
                addNotification('Поставщик обновлён', 'success');
            } else {
                await createSupplier(data);
                addNotification('Поставщик создан', 'success');
            }
            setShow(false);
            setEditing(null);
            setForm({
                code: '',
                name: '',
                taxId: '',
                registrationCode: '',
                email: '',
                phone: '',
                currency: 'RUB',
                defaultLeadTimeDays: 5,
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
        { key: 'taxId', label: 'ИНН' },
        { key: 'registrationCode', label: 'КПП' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Телефон' },
        { key: 'currency', label: 'Валюта' },
        {
            key: 'defaultLeadTimeDays',
            label: 'Срок поставки, дни',
        },
        {
            key: 'active',
            label: 'Активен',
            format: (val) => (val ? 'Да' : 'Нет'),
        },
    ];

    const fields = [
        { key: 'code', fieldType: 'text', label: 'Код', required: true, placeholder: 'Уникальный код' },
        { key: 'name', fieldType: 'text', label: 'Название*', required: true, placeholder: 'Например, ООО Поставка' },
        { key: 'taxId', fieldType: 'text', label: 'ИНН', required: false, placeholder: '10 или 12 цифр' },
        { key: 'registrationCode', fieldType: 'text', label: 'КПП', required: false, placeholder: '9 цифр (для юрлиц)' },
        { key: 'email', fieldType: 'email', label: 'Email', required: false, placeholder: 'office@supplier.example' },
        { key: 'phone', fieldType: 'tel', label: 'Телефон', required: false, placeholder: '+7-900-000-00-00' },
        { key: 'currency', fieldType: 'text', label: 'Валюта', required: true, placeholder: 'RUB' },
        {
            key: 'defaultLeadTimeDays',
            fieldType: 'number',
            label: 'Срок поставки по умолчанию (дни)',
            required: false,
            min: 0,
            step: 1,
        },
        { key: 'active', fieldType: 'checkbox', label: 'Активен' },
    ];

    const addButton = <Button onClick={openAdd}>+ Новый поставщик</Button>;

    return (
        <div className="purchasing-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Поставщики</h2>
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
                data={suppliers}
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
                title={editing ? 'Редактирование поставщика' : 'Новый поставщик'}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving || loading}
            />
        </div>
    );
};

export default Suppliers;