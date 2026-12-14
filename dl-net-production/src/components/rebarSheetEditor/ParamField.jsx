import React from 'react'
import Field from './Field';
import HelpTip from './HelpTip';


// Input for one parameter of a figure, as defined in rebarLibrary.json
// (type number / integer / text / select / checkbox)
function ParamField(props) {

    //From props
    const param = props.param   // { key, label, help, type, unit, required, options, placeholder, wide }
    const value = props.value
    const error = props.error
    // props.onChange(value)


    if (param.type === 'checkbox') {
        return (
            <label className={`field checkbox ${error ? 'invalid' : ''}`}>
                <span className="checkbox_row">
                    <input type="checkbox" checked={Boolean(value)} onChange={(e) => props.onChange(e.target.checked)} />
                    {param.label}
                    <HelpTip text={param.help} />
                </span>
                {error && <span className="field_error">{error}</span>}
            </label>
        )
    }

    const unit = param.unit && param.unit !== 'un' ? ` [${param.unit}]` : ''
    const label = `${param.label}${unit}${param.required ? ' *' : ''}`

    return (
        <Field label={label} help={param.help} error={error} wide={param.wide}>
            {param.type === 'select' ? (
                <select value={value} onChange={(e) => props.onChange(e.target.value)}>
                    {param.options.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                </select>
            ) : (
                <input
                    type="text"
                    inputMode={param.type === 'text' ? undefined : 'decimal'}
                    value={value ?? ''}
                    placeholder={param.placeholder ?? ''}
                    onChange={(e) => props.onChange(e.target.value)}
                />
            )}
        </Field>
    )
}

export default ParamField
