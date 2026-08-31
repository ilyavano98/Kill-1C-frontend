import React, { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import {
    getCounterparties,
    createCounterparty,
    updateCounterparty,
    deleteCounterparty,
} from '../../api/api';
import { DataTable } from '../components/DataTable/DataTable';
import { useCrud } from '../../hooks/useCrud';
import { useNotification } from '../../components/NotificationProvider';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import EntityModal from '../components/EntityModal';
import CounterpartyDetail from './CounterpartyDetail';
import './Counterparties.css';

const Counterparties = () => {
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { addNotification } = useNotification();
    const [saving, setSaving] = useState(false);
    const [filterName, setFilterName] = useState('');
    const [selectedId, setSelectedId] = useState(null);
    const [showDetail, setShowDetail] = useState(false);

    const {
        items: counterparties,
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
        getItems: getCounterparties,
        deleteItem: deleteCounterparty,
        initialForm: {
            code: '',
            type: 'LEGAL_ENTITY',
            shortName: '',
            fullName: '',
            taxId: '',
            registrationCode: '',
            stateRegistrationNumber: '',
            countryCode: 'RU',
            email: '',
            phone: '',
            currency: 'RUB',
            defaultLeadTimeDays: 0,
            roles: ['SUPPLIER'],
            active: true,
        },
        entityName: 'Контрагент',
    });

    const handleSave = async (payload) => {
        setSaving(true);
        try {
            const data = {
                code: payload.code,
                type: payload.type,
                shortName: payload.shortName,
                fullName: payload.fullName,
                taxId: payload.taxId || '',
                registrationCode: payload.registrationCode || '',
                stateRegistrationNumber: payload.stateRegistrationNumber || '',
                countryCode: payload.countryCode,
                email: payload.email || '',
                phone: payload.phone || '',
                currency: payload.currency,
                defaultLeadTimeDays: Number(payload.defaultLeadTimeDays) || 0,
                roles: payload.roles || [],
                active: payload.active !== undefined ? payload.active : true,
            };
            if (editing) {
                await updateCounterparty(editing.id, data);
                addNotification('Контрагент обновлён', 'success');
            } else {
                await createCounterparty(data);
                addNotification('Контрагент создан', 'success');
            }
            setShow(false);
            setEditing(null);
            setForm({
                code: '',
                type: 'LEGAL_ENTITY',
                shortName: '',
                fullName: '',
                taxId: '',
                registrationCode: '',
                stateRegistrationNumber: '',
                countryCode: 'RU',
                email: '',
                phone: '',
                currency: 'RUB',
                defaultLeadTimeDays: 0,
                roles: ['SUPPLIER'],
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

    const customFilters = {};
    if (filterName) customFilters.name = filterName;

    const columns = [
        { key: 'id', label: 'ID' },
        { key: 'code', label: 'Код' },
        { key: 'shortName', label: 'Краткое название' },
        { key: 'fullName', label: 'Полное название' },
        { key: 'taxId', label: 'ИНН' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Телефон' },
        {
            key: 'roles',
            label: 'Роли',
            getDisplayValue: (item) => (item.roles || []).join(', '),
        },
        {
            key: 'active',
            label: 'Активен',
            format: (val) => (val ? 'Да' : 'Нет'),
        },
    ];

    const addButton = <Button onClick={openAdd}>+ Новый контрагент</Button>;

    const fields = [
        { key: 'code', fieldType: 'text', label: 'Код', required: true, placeholder: 'Уникальный код' },
        {
            key: 'type',
            fieldType: 'select',
            label: 'Тип',
            required: true,
            options: [
                { value: 'LEGAL_ENTITY', label: 'Юридическое лицо' },
                { value: 'SOLE_PROPRIETOR', label: 'ИП' },
                { value: 'INDIVIDUAL', label: 'Физическое лицо' },
            ],
        },
        { key: 'shortName', fieldType: 'text', label: 'Краткое название', required: true, placeholder: 'Например, ООО Поставка' },
        { key: 'fullName', fieldType: 'text', label: 'Полное название', required: false, placeholder: 'Общество с ограниченной ответственностью Поставка' },
        { key: 'taxId', fieldType: 'text', label: 'ИНН', required: false, placeholder: '10 или 12 цифр' },
        { key: 'registrationCode', fieldType: 'text', label: 'КПП', required: false, placeholder: '9 цифр (для юрлиц)' },
        { key: 'stateRegistrationNumber', fieldType: 'text', label: 'ОГРН/ОГРНИП', required: false, placeholder: '13 или 15 цифр' },
        { key: 'countryCode', fieldType: 'text', label: 'Код страны', required: true, placeholder: 'RU' },
        { key: 'email', fieldType: 'text', label: 'Email', required: false, placeholder: 'office@example.com' },
        { key: 'phone', fieldType: 'text', label: 'Телефон', required: false, placeholder: '+7-900-000-00-00' },
        { key: 'currency', fieldType: 'text', label: 'Валюта', required: true, placeholder: 'RUB' },
        { key: 'defaultLeadTimeDays', fieldType: 'number', label: 'Срок поставки по умолчанию (дни)', required: false, placeholder: '0' },
        {
            key: 'roles',
            fieldType: 'checkboxGroup',
            label: 'Роли',
            required: false,
            options: [
                { value: 'SUPPLIER', label: 'Поставщик' },
                { value: 'CUSTOMER', label: 'Клиент' },
                { value: 'CARRIER', label: 'Перевозчик' },
                { value: 'SERVICE_PROVIDER', label: 'Исполнитель услуг' },
                { value: 'OTHER', label: 'Другое' },
            ],
        },
        { key: 'active', fieldType: 'checkbox', label: 'Активен' },
    ];

    const handleRowClick = (item) => {
        setSelectedId(item.id);
        setShowDetail(true);
    };

    return (
        <div className="counterparties-page">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h2>Контрагенты</h2>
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
                data={counterparties}
                columns={columns}
                idField="id"
                itemsPerPage={12}
                addButton={null}
                onEdit={openEdit}
                onDelete={del}
                isMobile={isMobile}
                customFilters={customFilters}
                clickableColumnKey="shortName" // <-- добавлено: клик по краткому названию открывает редактирование
            />

            <EntityModal
                show={show}
                onHide={() => setShow(false)}
                title={editing ? 'Редактирование контрагента' : 'Новый контрагент'}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={handleSave}
                loading={saving || loading}
            />

            {showDetail && selectedId && (
                <CounterpartyDetail
                    id={selectedId}
                    onClose={() => setShowDetail(false)}
                />
            )}
        </div>
    );
};

export default Counterparties;