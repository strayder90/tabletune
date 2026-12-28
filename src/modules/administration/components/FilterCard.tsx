import type {ReactNode} from 'react';
import {ButtonBase} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import MetricCard from '@modules/app/components/MetricCard';

interface FilterCardProps {
    label: string;
    value: ReactNode;
    description: string;
    icon: SvgIconComponent;
    /** A colour value, not a palette name. */
    color: string;
    selected: boolean;
    onClick: () => void;
}

/** A number that also filters the list below it. A second click shows everything again. */
function FilterCard({color, selected, onClick, ...card}: FilterCardProps) {
    return (
        <ButtonBase
            aria-pressed={selected}
            onClick={onClick}
            sx={{
                display: 'block', minWidth: 0, textAlign: 'left', borderRadius: 2.5,
                outline: selected ? `2px solid ${color}` : 'none',
                '&.Mui-focusVisible': {outline: '2px solid', outlineColor: 'primary.light'},
            }}
        >
            <MetricCard {...card} accent={color} tintBg={alpha(color, 0.12)} />
        </ButtonBase>
    );
}

export default FilterCard;
