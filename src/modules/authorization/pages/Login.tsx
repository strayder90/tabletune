import React, {useState} from 'react';
import {
    Box,
    Button,
    TextField,
    IconButton,
    InputAdornment,
    OutlinedInput,
    FormControl,
    InputLabel,
} from '@mui/material';
import {Visibility, VisibilityOff} from '@mui/icons-material';

const LoginPage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();

        console.log('Logging in with', {email, password});
    };

    return (
        <Box component='form' className='login-form' onSubmit={handleSubmit} noValidate>
            <TextField
                label='Email Address'
                required
                type='email'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete='email'
            />
            <FormControl variant='outlined'>
                <InputLabel htmlFor='password' required>Password</InputLabel>
                <OutlinedInput
                    id='password'
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    endAdornment={
                        <InputAdornment position='end'>
                            <IconButton
                                onClick={() => setShowPassword(prev => !prev)}
                                edge='end'
                            >
                                {showPassword ? <VisibilityOff/> : <Visibility/>}
                            </IconButton>
                        </InputAdornment>
                    }
                    label='Password'
                />
            </FormControl>

            <Button type='submit' variant='contained'>
                Log In
            </Button>
        </Box>
    );
};

export default LoginPage;
