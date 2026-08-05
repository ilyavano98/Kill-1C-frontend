import React, { useEffect } from 'react';
import EntityModal from "../pages/components/EntityModal";

export const AppointmentModal = ({
                                     show,
                                     onHide,
                                     editing,
                                     form,
                                     setForm,
                                     clients,
                                     cars,
                                     services,
                                     employees,
                                     bays,
                                     onSave,
                                     loading,
                                 }) => {
    // Фильтрация автомобилей по выбранному клиенту
    const filteredCars = cars.filter(car => car.clientIds?.includes(Number(form.clientId)));

    // Автоматическое заполнение цены при выборе услуги
    useEffect(() => {
        if (form.serviceId) {
            const selectedService = services.find(s => s.id === Number(form.serviceId));
            if (selectedService && selectedService.price !== form.price) {
                setForm(prev => ({ ...prev, price: selectedService.price }));
            }
        }
    }, [form.serviceId, services, setForm, form.price]);

    // Конфигурация полей для EntityModal
    const fields = [
        {
            key: 'dateTime',
            fieldType: 'datetime',
            label: 'Дата и время',
            placeholder: 'Выберите дату и время',
        },
        {
            key: 'clientId',
            fieldType: 'select',
            label: 'Клиент',
            placeholder: 'Выберите клиента',
            options: clients.map(c => ({ value: c.id, label: c.name })),
        },
        {
            key: 'carId',
            fieldType: 'select',
            label: 'Авто',
            required: false,
            placeholder: 'Выберите авто',
            options: filteredCars.map(c => ({ value: c.id, label: c.plate })),
        },
        {
            key: 'serviceId',
            fieldType: 'select',
            label: 'Услуга',
            placeholder: 'Выберите услугу',
            options: services.map(s => ({ value: s.id, label: `${s.name} (${s.price} ₽)` })),
        },
        {
            key: 'employeeId',
            fieldType: 'select',
            label: 'Сотрудник',
            required: false,
            placeholder: 'Выберите сотрудника',
            options: employees.map(e => ({ value: e.id, label: e.name })),
        },
        {
            key: 'washBayId',
            fieldType: 'select',
            label: 'Место',
            placeholder: 'Не выбрано',
            options: bays.map(b => ({ value: b.id, label: b.name })),
        },
        {
            key: 'status',
            fieldType: 'select',
            label: 'Статус',
            placeholder: 'Выберите статус',
            options: [
                { value: 'pending', label: 'Ожидает' },
                { value: 'confirmed', label: 'Подтверждена' },
                { value: 'arrived', label: 'Приехал' },
                { value: 'in_wash', label: 'На мойке' },
                { value: 'completed', label: 'Завершена' },
                { value: 'cancelled', label: 'Отменена' },
            ],
        },
        {
            key: 'price',
            fieldType: 'number',
            label: 'Цена',
            placeholder: 'Введите цену',
            min: 0,
            step: 0.01,
        },
        {
            key: 'comment',
            fieldType: 'textarea',
            label: 'Комментарий',
            required: false,
            placeholder: 'Дополнительная информация',
        },
    ];

    return (
        <EntityModal
            show={show}
            onHide={onHide}
            title={editing ? 'Редактирование записи' : 'Новая запись'}
            fields={fields}
            form={form}
            setForm={setForm}
            onSave={onSave}
            loading={loading}
        />
    );
};