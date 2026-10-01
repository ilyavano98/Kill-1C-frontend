import React from 'react';
import { Button, Spinner } from 'react-bootstrap';
import { getOrganizations, createOrganization, updateOrganization, deleteOrganization } from '../api/api';
import { DataTable } from "./components/DataTable/DataTable";
import TableEditor from '../components/TableEditor';
import EntityModal from './components/EntityModal';
import { useCrud } from '../hooks/useCrud';
import { useTerm } from '../hooks/useConfig';
import {useMediaQuery} from "../hooks/useMediaQuery";

const CarWashes = () => {
    // --- Определяем мобильное устройство ---
    const isMobile = useMediaQuery('(max-width: 768px)');
    const t = useTerm();

    const initialForm = {
        name: '',
        address: '',
        type: 'BRANCH',
        parentId: '',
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
        getItems: getOrganizations,
        createItem: createOrganization,
        updateItem: updateOrganization,
        deleteItem: deleteOrganization,
        initialForm,
        entityName: t('organization'),
        // PUT /organizations — полная замена: всегда шлём полное тело карточки
        // (отсутствие isActive/type/parentId сбрасывает их в дефолты бэкенда)
        transformPayload: (data) => ({
            name: data.name,
            address: data.address || null,
            isActive: Boolean(data.isActive),
            type: data.type || 'BRANCH',
            parentId: data.parentId || null,
        }),
        transformItemForEdit: (item) => ({
            name: item.name || '',
            address: item.address || '',
            type: item.type || 'BRANCH',
            parentId: item.parentId || '',
            isActive: item.isActive !== undefined ? item.isActive : true,
        }),
    });

    const getOrganizationName = (id) => items.find((o) => o.id === id)?.name || id || '—';

    // ----- Базовое описание всех возможных колонок -----
    const allColumns = [
        { key: 'name', label: 'Название', filterType: 'text' },
        { key: 'address', label: 'Адрес', filterType: 'text' },
        { key: 'type', label: 'Тип', filterType: 'text' },
        {
            key: 'parentId',
            label: 'Родительская организация',
            filterType: 'text',
            getDisplayValue: (item) => (item.parentId ? getOrganizationName(item.parentId) : '—'),
        },
        { key: 'isActive', label: 'Активна', filterType: 'text', format: (val) => (val ? 'Да' : 'Нет') },
    ];

    // ----- Поля для модального окна -----
    const fields = [
        { key: 'name', placeholder: 'Название' },
        { key: 'address', placeholder: 'Адрес' },
        { key: 'type', placeholder: 'Тип (например, BRANCH)' },
        {
            key: 'parentId',
            fieldType: 'select',
            placeholder: 'Не выбрано',
            // Организация не может быть родителем самой себя
            options: items
                .filter((o) => o.id !== editing?.id)
                .map((o) => ({ value: o.id, label: o.name })),
        },
        { key: 'isActive', fieldType: 'checkbox', label: 'Активна' },
    ];

    const addButton = <Button onClick={openAdd}>+ {t('organization')}</Button>;

    return (
        <>
            <TableEditor tableName="carwashes" allColumns={allColumns} isMobile={isMobile}>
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
                title={editing ? t('organization', 'editTitle', 'Редактирование организации') : t('organization', 'createTitle', 'Новая организация')}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={save}
                loading={loading}
            />
        </>
    );
};

export default CarWashes;