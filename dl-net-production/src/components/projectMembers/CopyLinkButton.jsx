import React, { useState } from 'react'


// Copies an invitation link to the clipboard and shows "Copiado" for 2 s
function CopyLinkButton(props) {

    //From props
    const link = props.link
    const disabled = props.disabled

    //To show Components
    const [isCopied, setIsCopied] = useState(false)


    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(link)
            setIsCopied(true)
            setTimeout(() => setIsCopied(false), 2000)
        } catch {
            window.prompt('Copia el enlace de la invitación:', link)
        }
    }


    return (
        <button type="button" onClick={() => copyLink()} disabled={disabled}>
            {isCopied ? 'Copiado' : 'Copiar enlace'}
        </button>
    )
}

export default CopyLinkButton
