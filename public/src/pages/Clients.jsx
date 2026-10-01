import React, { useState } from 'react';
import { Button, Spinner } from 'react-bootstrap';
import { getClients, createClient, updateClient, deleteClient } from '../api/api';
import { DataTable } from "./components/DataTable/DataTable";
import { AuditHistoryModal } from './components/AuditHistoryModal';
import TableEditor from '../components/TableEditor';
import EntityModal from './components/EntityModal';
import { useCrud } from '../hooks/useCrud';
import { useTerm } from '../hooks/useConfig';
import {useMediaQuery} from "../hooks/useMediaQuery";

const Clients = () => {
    // --- Определяем мобильное устройство ---
    const isMobile = useMediaQuery('(max-width: 768px)');

    // --- История изменений (аудит, audit-api.md) ---
    const [historyItem, setHistoryItem] = useState(null);

    const initialForm = {
        name: '',
        phone: '',
        email: '',
        preferences: '',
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
        getItems: getClients,
        createItem: createClient,
        updateItem: updateClient,
        deleteItem: deleteClient,
        initialForm,
        entityName: 'Запись о клиенте',
        transformItemForEdit: (item) => ({
            name: item.name || '',
            phone: item.phone || '',
            email: item.email || '',
            preferences: item.preferences || '',
        }),
    });

    const allColumns = [
        { key: 'name', label: 'ФИО', filterType: 'text' },
        { key: 'phone', label: 'Телефон', filterType: 'text' },
        { key: 'email', label: 'Электронная почта', filterType: 'text' },
    ];

    const fields = [
        { key: 'name', placeholder: 'Имя' },
        { key: 'phone', fieldType: 'tel', placeholder: 'Телефон' },
        { key: 'email', fieldType: 'email', placeholder: 'Email', required: false},
    ];

    const t = useTerm();
    const addButton = <Button onClick={openAdd}>+ {t('client')}</Button>;

    return (
        <>
            <TableEditor tableName="clients" allColumns={allColumns} isMobile={isMobile}>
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
                                onHistory={setHistoryItem}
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
                title={editing ? t('client', 'editTitle', 'Редактирование клиента') : t('client', 'createTitle', 'Новый клиент')}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={save}
                loading={loading}
            />

            <AuditHistoryModal
                show={!!historyItem}
                onHide={() => setHistoryItem(null)}
                entityType="CLIENT"
                entityId={historyItem?.id}
                entityLabel={historyItem?.name}
            />
        </>
    );
};

export default Clients;