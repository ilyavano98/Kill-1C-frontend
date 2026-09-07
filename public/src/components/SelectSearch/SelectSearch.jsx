import React from 'react';
import Select from 'react-select';
import './SelectSearch.css';

const SelectSearch = ({
                          options = [],
                          value,
                          onChange,
                          placeholder = 'Выберите...',
                          isClearable = true,
                          isDisabled = false,
                          isLoading = false,
                          className = '',
                          isMulti = false,
                          menuPortalTarget = document.body,
                          ...props
                      }) => {
    // Для мультиселекта value — массив значений, для одиночного — одно значение
    const getSelectedOption = () => {
        if (isMulti) {
            if (!Array.isArray(value)) return [];
            return options.filter(opt => value.includes(opt.value));
        } else {
            return options.find(opt => opt.value === value) || null;
        }
    };

    const selectedOption = getSelectedOption();

    const handleChange = (selected) => {
        if (isMulti) {
            // selected — массив объектов { value, label }
            const values = selected ? selected.map(opt => opt.value) : [];
            onChange(values);
        } else {
            onChange(selected ? selected.value : null);
        }
    };

    return (
        <Select
            options={options}
            value={selectedOption}
            onChange={handleChange}
            placeholder={placeholder}
            isClearable={isClearable}
            isDisabled={isDisabled}
            isLoading={isLoading}
            isMulti={isMulti}
            className={`react-select-container ${className}`}
            classNamePrefix="react-select"
            menuPortalTarget={menuPortalTarget}
            menuPosition="fixed"
            styles={{
                menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                menu: (base) => ({ ...base, zIndex: 9999 }),
            }}
            {...props}
        />
    );
};

export default SelectSearch;