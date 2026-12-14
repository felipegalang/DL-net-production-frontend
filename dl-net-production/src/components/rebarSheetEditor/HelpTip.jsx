import React from 'react'


// "i" icon that shows an explanation on hover or keyboard focus.
// The texts of the figures come from "help" in src/library/rebarLibrary.json.
function HelpTip(props) {

    //From props
    const text = props.text


    if (!text) return null

    return (
        <span
            className="help_tip"
            tabIndex={0}
            role="img"
            aria-label={text}
            onClick={(e) => e.preventDefault()} // inside a <label>: don't focus the input
        >
            i
            <span className="help_text" aria-hidden="true">{text}</span>
        </span>
    )
}

export default HelpTip
