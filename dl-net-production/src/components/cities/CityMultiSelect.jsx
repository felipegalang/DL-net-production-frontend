import React from 'react'
import CitySelect from './CitySelect';
import './cities.css';


// Several cities (e.g. the cities a plant delivers to): chips that can be
// removed and a select to add one more.
function CityMultiSelect(props) {

    //From props
    const value = props.value ?? []             // [{ id, name, department }]
    const disabled = props.disabled
    // props.onChange([{ id, name, department }])

    //Functions
    const remove = (id) => props.onChange(value.filter((city) => city.id !== id))


    return (
        <div className="city_multi">
            {value.length > 0 && (
                <ul className="city_chips">
                    {value.map((city) => (
                        <li key={city.id}>
                            {city.name}
                            <button
                                type="button"
                                onClick={() => remove(city.id)}
                                disabled={disabled}
                                aria-label={`Quitar ${city.name}`}
                            >
                                ×
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <CitySelect
                value={null}
                exclude={value.map((city) => city.id)}
                placeholder="+ Agregar ciudad"
                disabled={disabled}
                ariaLabel="Agregar ciudad"
                onChange={(id, city) => {
                    if (id !== null) props.onChange([...value, city])
                }}
            />
        </div>
    )
}

export default CityMultiSelect
