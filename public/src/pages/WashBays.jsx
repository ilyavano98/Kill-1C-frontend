import React from 'react';
import { Button, Spinner } from 'react-bootstrap';
import { getResources, getOrganizations, createResource, updateResource, deleteResource } from '../api/api';
import { DataTable } from "./components/DataTable/DataTable";
import TableEditor from '../components/TableEditor';
import EntityModal from './components/EntityModal';
import { useCrud } from '../hooks/useCrud';
import { useTerm } from '../hooks/useConfig';
import {useMediaQuery} from "../hooks/useMediaQuery";

// Типы ресурсов — строгий enum бэкенда (organizations-api.md)
const RESOURCE_TYPES = [
    { value: 'ROOM', label: 'Помещение' },
    { value: 'OFFICE', label: 'Кабинет' },
    { value: 'WORKPLACE', label: 'Рабочее место' },
    { value: 'LIFT', label: 'Подъёмник' },
    { value: 'DOCTOR', label: 'Врач' },
    { value: 'SPECIALIST', label: 'Специалист' },
    { value: 'CHECKOUT', label: 'Касса' },
    { value: 'DELIVERY_VEHICLE', label: 'Транспорт доставки' },
    { value: 'EQUIPMENT', label: 'Оборудование' },
    { value: 'WASH_BAY', label: 'Пост мойки' },
];
const getResourceTypeLabel = (type) =>
    RESOURCE_TYPES.find((rt) => rt.value === type)?.label || type || '—';

const WashBays = () => {
    // --- Определяем мобильное устройство ---
    const isMobile = useMediaQuery('(max-width: 768px)');
    const t = useTerm();

    const initialForm = {
        organizationUnitId: '',
        name: '',
        description: '',
        type: 'WORKPLACE',
        isActive: true,
    };

    const {
        items,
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
        getItems: getResources,
        createItem: createResource,
        updateItem: updateResource,
        deleteItem: deleteResource,
        initialForm,
        entityName: t('resource'),
        // PUT /resources — полная замена: type шлём явно (иначе бэкенд
        // сбросит его в WORKPLACE); organizationUnitId — обязательное поле
        transformPayload: (data) => ({
            organizationUnitId: Number(data.organizationUnitId),
            name: data.name,
            description: data.description || null,
            type: data.type || 'WORKPLACE',
            isActive: Boolean(data.isActive),
        }),
        transformItemForEdit: (item) => ({
            // fallback на legacy carWashId — на случай старых данных
            organizationUnitId: item.organizationUnitId ?? item.carWashId ?? '',
            name: item.name || '',
            description: item.description || '',
            type: item.type || 'WORKPLACE',
            isActive: item.isActive !== undefined ? item.isActive : true,
        }),
    });

    const [organizations, setOrganizations] = React.useState([]);
    React.useEffect(() => {
        const load = async () => {
            try {
                const data = await getOrganizations();
                setOrganizations(Array.isArray(data) ? data : data?.data || []);
            } catch (e) {
                console.error('LOAD ORGANIZATIONS ERROR:', e);
            }
        };
        load();
    }, []);

    const getOrganizationName = (id) =>
        organizations.find((o) => o.id === id)?.name || id || '—';

    const allColumns = [
        { key: 'name', label: 'Название', filterType: 'text' },
        {
            key: 'organizationUnitId',
            label: t('organization'),
            filterType: 'text',
            getDisplayValue: (item) => getOrganizationName(item.organizationUnitId ?? item.carWashId),
        },
        {
            key: 'type',
            label: 'Тип',
            filterType: 'text',
            getDisplayValue: (item) => getResourceTypeLabel(item.type),
        },
        { key: 'isActive', label: 'Активно', filterType: 'text', format: (val) => (val ? 'Да' : 'Нет') },
    ];

    const fields = [
        {
            key: 'organizationUnitId',
            fieldType: 'select',
            placeholder: 'Не выбрано',
            options: organizations.map((o) => ({ value: o.id, label: o.name })),
        },
        { key: 'name', placeholder: 'Название' },
        { key: 'description', placeholder: 'Описание' },
        {
            key: 'type',
            fieldType: 'select',
            placeholder: 'Выберите тип',
            options: RESOURCE_TYPES,
        },
        { key: 'isActive', fieldType: 'checkbox', label: 'Активно' },
    ];

    const addButton = <Button onClick={openAdd}>+ {t('resource')}</Button>;

    return (
        <>
            <TableEditor tableName="washbays" allColumns={allColumns} isMobile={isMobile}>
                {({ visibleColumns, isEditing, onReorder }) => (
                    <>
                        {loading ? (
                            <div className="text-center my-5">
                                <Spinner animation="border" variant="primary" />
                                <p className="mt-2">Загрузка данных...</p>
                            </div>
                        ) : (
                            <DataTable
                                data={items}
                                columns={visibleColumns}
                                idField="id"
                                itemsPerPage={12}
                                addButton={addButton}
                                onEdit={openEdit}
                                onDelete={del}
                                onReorder={onReorder}
                                isMobile={isMobile}
                                isEditing={isEditing}
                            />
                        )}
                    </>
                )}
            </TableEditor>

            <EntityModal
                show={show}
                onHide={() => setShow(false)}
                title={editing ? t('resource', 'editTitle', 'Редактирование ресурса') : t('resource', 'createTitle', 'Новый ресурс')}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={save}
                loading={loading}
            />
        </>
    );
};

export default WashBays;