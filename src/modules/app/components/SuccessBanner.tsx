import AppBanner from '@modules/app/components/AppBanner';

interface SuccessBannerProps {
    message: string;
    onClose: () => void;
}

function SuccessBanner({message, onClose}: SuccessBannerProps) {
    return <AppBanner severity='success' onClose={onClose}>{message}</AppBanner>;
}

export default SuccessBanner;
