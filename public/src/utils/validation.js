export const validateField = (field, value) => {

    // Если поле необязательное и значение пустое – пропускаем
    if (field.required === false && (value === '' || value === null || value === undefined)) {
        return null;
    }

    // Обязательное поле и пустое значение
    if (field.required !== false && (value === '' || value === null || value === undefined)) {
        return field.errorMessage || 'Поле обязательно для заполнения';
    }

    // Валидация по типу
    switch (field.fieldType) {
        case 'email': {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                return 'Введите корректный email';
            }
            break;
        }
        case 'tel': {
            const clean = value.replace(/[\s()\-]/g, '');
            const phoneRegex = /^\+7\d{10}$/;
            if (!phoneRegex.test(clean)) {
                return 'Введите номер в формате +7XXXXXXXXXX (10 цифр)';
            }
            break;
        }
        case 'number': {
            const num = Number(value);
            if (isNaN(num)) {
                return 'Введите число';
            }
            if (field.min !== undefined && num < field.min) {
                return `Значение не может быть меньше ${field.min}`;
            }
            if (field.step !== undefined) {
                if (field.step === 1 && !Number.isInteger(num)) {
                    return 'Значение должно быть целым числом';
                }
            }
            break;
        }
        case 'datetime': {
            const date = new Date(value);
            if (isNaN(date.getTime())) {
                return 'Введите корректную дату и время';
            }
            let minDate;
            if (field.min) {
                minDate = new Date(field.min);
            } else {
                minDate = new Date();
                minDate.setFullYear(minDate.getFullYear() - 100);
            }
            if (date < minDate) {
                const minDateStr = minDate.toLocaleDateString('ru-RU', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                });
                return `Дата не может быть раньше ${minDateStr}`;
            }
            break;
        }
        default:
            break;
    }

    // Если поле имеет паттерн (для текстовых полей)
    if (field.pattern && typeof value === 'string') {
        const regex = new RegExp(field.pattern);
        if (!regex.test(value)) {
            return field.errorMessage || 'Неверный формат';
        }
    }

    return null;
};

export const formatPhone = (field, value) => {

    let cleaned = input.replace(/[^\d+]/g, '');
    if (!cleaned.startsWith('+7')) {
        if (cleaned.startsWith('7')) {
            cleaned = '+7' + cleaned.slice(1);
        } else if (cleaned.startsWith('+')) {
            // оставляем как есть
        } else {
            cleaned = '+7' + cleaned;
        }
    }
    let digits = cleaned.replace(/[^\d]/g, '');
    if (digits.startsWith('7')) {
        digits = digits.slice(0, 11);
    } else {
        digits = digits.slice(0, 11);
    }
    let formatted = '+7';
    if (digits.length > 1) {
        const d = digits.slice(1);
        if (d.length > 0) {
            formatted += ' (';
            formatted += d.slice(0, 3);
        }
        if (d.length > 3) {
            formatted += ') ';
            formatted += d.slice(3, 6);
        }
        if (d.length > 6) {
            formatted += '-';
            formatted += d.slice(6, 8);
        }
        if (d.length > 8) {
            formatted += '-';
            formatted += d.slice(8, 10);
        }
    }
    return formatted;
};