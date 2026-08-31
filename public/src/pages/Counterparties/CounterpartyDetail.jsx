import React, { useState, useEffect } from 'react';
import { Modal, Tab, Tabs, Button } from 'react-bootstrap';
import { useNotification } from '../../components/NotificationProvider';
import EntityList from './EntityList';
import {
    getAddresses,
    createAddress,
    updateAddress,
    deleteAddress,
    getBankAccounts,
    createBankAccount,
    updateBankAccount,
    deleteBankAccount,
    getContacts,
    createContact,
    updateContact,
    deleteContact,
    getContracts,
    createContract,
    updateContract,
    deleteContract,
    getEdoProfiles,
    createEdoProfile,
    updateEdoProfile,
    deleteEdoProfile,
} from '../../api/api';

const CounterpartyDetail = ({ id, onClose }) => {
    const { addNotification } = useNotification();
    const [activeTab, setActiveTab] = useState('addresses');

    // Поля для адресов
    const addressFields = [
        { key: 'type', fieldType: 'select', label: 'Тип', required: true, options: [
                { value: 'LEGAL', label: 'Юридический' },
                { value: 'ACTUAL', label: 'Фактический' },
                { value: 'POSTAL', label: 'Почтовый' },
            ]},
        { key: 'countryCode', fieldType: 'text', label: 'Код страны', required: true },
        { key: 'postalCode', fieldType: 'text', label: 'Индекс', required: false },
        { key: 'region', fieldType: 'text', label: 'Регион', required: false },
        { key: 'city', fieldType: 'text', label: 'Город', required: false },
        { key: 'street', fieldType: 'text', label: 'Улица', required: false },
        { key: 'building', fieldType: 'text', label: 'Дом', required: false },
        { key: 'office', fieldType: 'text', label: 'Офис', required: false },
        { key: 'formatted', fieldType: 'text', label: 'Полный адрес', required: false },
        { key: 'active', fieldType: 'checkbox', label: 'Активен' },
    ];

    // Поля для банковских счетов
    const bankAccountFields = [
        { key: 'accountNumber', fieldType: 'text', label: 'Номер счета', required: true },
        { key: 'bankName', fieldType: 'text', label: 'Банк', required: true },
        { key: 'bic', fieldType: 'text', label: 'БИК', required: true },
        { key: 'correspondentAccount', fieldType: 'text', label: 'Корр. счет', required: false },
        { key: 'currency', fieldType: 'text', label: 'Валюта', required: true },
        { key: 'primaryAccount', fieldType: 'checkbox', label: 'Основной' },
        { key: 'active', fieldType: 'checkbox', label: 'Активен' },
    ];

    // Поля для контактов
    const contactFields = [
        { key: 'fullName', fieldType: 'text', label: 'ФИО', required: true },
        { key: 'position', fieldType: 'text', label: 'Должность', required: false },
        { key: 'email', fieldType: 'text', label: 'Email', required: false },
        { key: 'phone', fieldType: 'text', label: 'Телефон', required: false },
        { key: 'edoAuthority', fieldType: 'checkbox', label: 'Уполномочен на ЭДО' },
        { key: 'active', fieldType: 'checkbox', label: 'Активен' },
    ];

    // Поля для договоров
    const contractFields = [
        { key: 'number', fieldType: 'text', label: 'Номер', required: true },
        { key: 'contractDate', fieldType: 'date', label: 'Дата договора', required: false },
        { key: 'validFrom', fieldType: 'date', label: 'Действует с', required: false },
        { key: 'validTo', fieldType: 'date', label: 'Действует по', required: false },
        { key: 'status', fieldType: 'select', label: 'Статус', required: true, options: [
                { value: 'DRAFT', label: 'Черновик' },
                { value: 'ACTIVE', label: 'Активен' },
                { value: 'SUSPENDED', label: 'Приостановлен' },
                { value: 'CLOSED', label: 'Закрыт' },
            ]},
        { key: 'currency', fieldType: 'text', label: 'Валюта', required: true },
        { key: 'paymentTermDays', fieldType: 'number', label: 'Срок оплаты (дни)', required: false },
        { key: 'paymentTerms', fieldType: 'textarea', label: 'Условия оплаты', required: false },
        { key: 'deliveryTerms', fieldType: 'textarea', label: 'Условия поставки', required: false },
        { key: 'externalId', fieldType: 'text', label: 'Внешний ID', required: false },
    ];

    // Поля для ЭДО-профилей
    const edoProfileFields = [
        { key: 'operator', fieldType: 'text', label: 'Оператор', required: true },
        { key: 'participantId', fieldType: 'text', label: 'Идентификатор участника', required: true },
        { key: 'mailbox', fieldType: 'text', label: 'Ящик', required: false },
        { key: 'route', fieldType: 'text', label: 'Маршрут', required: false },
        { key: 'active', fieldType: 'checkbox', label: 'Активен' },
    ];

    return (
        <Modal show={true} onHide={onClose} size="xl" scrollable>
            <Modal.Header closeButton>
                <Modal.Title>Детали контрагента (ID: {id})</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className="mb-3">
                    <Tab eventKey="addresses" title="Адреса">
                        <EntityList
                            id={id}
                            entityName="Адрес"
                            getItems={getAddresses}
                            createItem={createAddress}
                            updateItem={updateAddress}
                            deleteItem={deleteAddress}
                            fields={addressFields}
                            columns={[
                                { key: 'type', label: 'Тип' },
                                { key: 'countryCode', label: 'Код' },
                                { key: 'postalCode', label: 'Индекс' },
                                { key: 'city', label: 'Город' },
                                { key: 'street', label: 'Улица' },
                                { key: 'building', label: 'Дом' },
                                { key: 'office', label: 'Офис' },
                                { key: 'formatted', label: 'Полный адрес' },
                                { key: 'active', label: 'Активен', format: (v) => v ? 'Да' : 'Нет' },
                            ]}
                        />
                    </Tab>
                    <Tab eventKey="bank-accounts" title="Банковские счета">
                        <EntityList
                            id={id}
                            entityName="Банковский счет"
                            getItems={getBankAccounts}
                            createItem={createBankAccount}
                            updateItem={updateBankAccount}
                            deleteItem={deleteBankAccount}
                            fields={bankAccountFields}
                            columns={[
                                { key: 'accountNumber', label: 'Счет' },
                                { key: 'bankName', label: 'Банк' },
                                { key: 'bic', label: 'БИК' },
                                { key: 'correspondentAccount', label: 'Корр. счет' },
                                { key: 'currency', label: 'Валюта' },
                                { key: 'primaryAccount', label: 'Основной', format: (v) => v ? 'Да' : 'Нет' },
                                { key: 'active', label: 'Активен', format: (v) => v ? 'Да' : 'Нет' },
                            ]}
                        />
                    </Tab>
                    <Tab eventKey="contacts" title="Контакты">
                        <EntityList
                            id={id}
                            entityName="Контакт"
                            getItems={getContacts}
                            createItem={createContact}
                            updateItem={updateContact}
                            deleteItem={deleteContact}
                            fields={contactFields}
                            columns={[
                                { key: 'fullName', label: 'ФИО' },
                                { key: 'position', label: 'Должность' },
                                { key: 'email', label: 'Email' },
                                { key: 'phone', label: 'Телефон' },
                                { key: 'edoAuthority', label: 'ЭДО', format: (v) => v ? 'Да' : 'Нет' },
                                { key: 'active', label: 'Активен', format: (v) => v ? 'Да' : 'Нет' },
                            ]}
                        />
                    </Tab>
                    <Tab eventKey="contracts" title="Договоры">
                        <EntityList
                            id={id}
                            entityName="Договор"
                            getItems={getContracts}
                            createItem={createContract}
                            updateItem={updateContract}
                            deleteItem={deleteContract}
                            fields={contractFields}
                            columns={[
                                { key: 'number', label: 'Номер' },
                                { key: 'contractDate', label: 'Дата' },
                                { key: 'validFrom', label: 'С' },
                                { key: 'validTo', label: 'По' },
                                { key: 'status', label: 'Статус' },
                                { key: 'currency', label: 'Валюта' },
                                { key: 'paymentTermDays', label: 'Срок оплаты' },
                                { key: 'externalId', label: 'Внешний ID' },
                            ]}
                        />
                    </Tab>
                    <Tab eventKey="edo-profiles" title="ЭДО-профили">
                        <EntityList
                            id={id}
                            entityName="ЭДО-профиль"
                            getItems={getEdoProfiles}
                            createItem={createEdoProfile}
                            updateItem={updateEdoProfile}
                            deleteItem={deleteEdoProfile}
                            fields={edoProfileFields}
                            columns={[
                                { key: 'operator', label: 'Оператор' },
                                { key: 'participantId', label: 'ID участника' },
                                { key: 'mailbox', label: 'Ящик' },
                                { key: 'route', label: 'Маршрут' },
                                { key: 'active', label: 'Активен', format: (v) => v ? 'Да' : 'Нет' },
                            ]}
                        />
                    </Tab>
                </Tabs>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onClose}>Закрыть</Button>
            </Modal.Footer>
        </Modal>
    );
};

export default CounterpartyDetail;