import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { loadConfig } from '../features/config/configSlice';

const AppInitializer = () => {
    const dispatch = useDispatch();

    useEffect(() => {
        dispatch(loadConfig());
    }, [dispatch]);

    return null; // ничего не рендерит
};

export default AppInitializer;