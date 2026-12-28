import {useTheme} from '@mui/material';

import StatusPill from '@modules/app/components/StatusPill';
import {SUPPORT_TOPICS} from '@modules/settings/constants/support';
import type {SupportTopic} from '@/types/firestore';

function SupportTopicPill({topic}: {topic: SupportTopic}) {
    const {palette} = useTheme();
    const {label, Icon, color} = SUPPORT_TOPICS[topic];

    return <StatusPill label={label} color={palette[color].main} Icon={Icon} />;
}

export default SupportTopicPill;
