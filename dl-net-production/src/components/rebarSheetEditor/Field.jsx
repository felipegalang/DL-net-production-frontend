import React from 'react'
import HelpTip from './HelpTip';


// Label + input of the rebar sheet editor, with its help tooltip and error
function Field(props) {

    //From props
    const label = props.label
    const help = props.help     // tooltip text
    const error = props.error   // validation message
    const wide = props.wide     // takes the whole row


    return (
        <label className={`field ${wide ? 'wide' : ''} ${error ? 'invalid' : ''}`}>
            <span className="field_label">{label}<HelpTip text={help} /></span>
            {props.children}
            {error && <span className="field_error">{error}</span>}
        </label>
    )
}

export default Field
