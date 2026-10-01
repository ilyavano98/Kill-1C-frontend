import React, { useState } from 'react';
import { Button, Spinner } from 'react-bootstrap';
import { getEmployees, createEmployee, updateEmployee, deleteEmployee } from '../api/api';
import { DataTable } from "./components/DataTable/DataTable";
import { AuditHistoryModal } from './components/AuditHistoryModal';
import TableEditor from '../components/TableEditor';
import EntityModal from './components/EntityModal';
import { useCrud } from '../hooks/useCrud';
import { useTerm } from '../hooks/useConfig';
import {useMediaQuery} from "../hooks/useMediaQuery";

const Employees = () => {
    // --- Определяем мобильное устройство ---
    const isMobile = useMediaQuery('(max-width: 768px)');

    // --- История изменений (аудит, audit-api.md) ---
    const [historyItem, setHistoryItem] = useState(null);

    const initialForm = {
        name: '',
        phone: '',
        role: '',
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
        getItems: getEmployees,
        createItem: createEmployee,
        updateItem: updateEmployee,
        deleteItem: deleteEmployee,
        initialForm,
        entityName: 'Сотрудник',
        transformItemForEdit: (item) => ({
            name: item.name || '',
            phone: item.phone || '',
            role: item.role || '',
        }),
    });

    const allColumns = [
        { key: 'name', label: 'Имя', filterType: 'text' },
        { key: 'phone', label: 'Телефон', filterType: 'text' },
        { key: 'role', label: 'Роль', filterType: 'text' },
    ];

    const fields = [
        { key: 'name', placeholder: 'Имя' },
        { key: 'phone', placeholder: 'Телефон' },
        { key: 'role', placeholder: 'Роль' },
    ];

    const t = useTerm();
    const addButton = <Button onClick={openAdd}>+ {t('employee')}</Button>;

    return (
        <>
            <TableEditor tableName="employees" allColumns={allColumns} isMobile={isMobile}>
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
                title={editing ? t('employee', 'editTitle', 'Редактирование сотрудника') : t('employee', 'createTitle', 'Новый сотрудник')}
                fields={fields}
                form={form}
                setForm={setForm}
                onSave={save}
                loading={loading}
            />

            <AuditHistoryModal
                show={!!historyItem}
                onHide={() => setHistoryItem(null)}
                entityType="EMPLOYEE"
                entityId={historyItem?.id}
                entityLabel={historyItem?.name}
            />
        </>
    );
};

export default Employees;