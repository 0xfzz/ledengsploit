from dependency_injector import containers, providers

from core.config import Config
from core.engine import PipelineEngine
from core.storage import ResultStorage, WorkspaceStorage


class Container(containers.DeclarativeContainer):
    wiring_config = containers.WiringConfiguration(modules=["api.routes"])

    config = providers.Singleton(Config)

    workspace_storage = providers.Singleton(WorkspaceStorage)
    result_storage_factory = providers.Factory(ResultStorage)

    pipeline_engine_factory = providers.Factory(
        PipelineEngine,
        config=config,
        result_storage_factory=result_storage_factory.provider,
    )

