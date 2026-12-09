import './projectCard.css';
import logo from '../../assets/images/DLNet logo.png';
import networkIcon from '../../assets/images/Network icon.svg';
import flejes from '../../assets/images/flejes 3.png';


// Formats a Date (or date string) as "17/05/2023, 13:20:32"
const formatDate = (date) => {
    if (!date) return "-";
    return new Date(date).toLocaleString("es-ES");
}

export const ProjectCard = ({ name, lastOpened, createdAt, onClick }) => {

    return (
        <div className="projectcard_container" onClick={onClick}>
            <div className="header">
                <div className="title">
                    {name}
                </div>
                <img src={networkIcon} alt="network" className="network-icon" />
            </div>

            <div className="body">
                <img src={logo} alt="DL-NET" className="logo" />
                <img src={flejes} alt="" className="flejes" />

                <div className="info">
                    <div className="label">última apertura</div>
                    <div className="date">{formatDate(lastOpened)}</div>
                    <div className="label">Fecha de creación</div>
                    <div className="date">{formatDate(createdAt)}</div>
                </div>
            </div>
        </div>
    );
};

export default ProjectCard;